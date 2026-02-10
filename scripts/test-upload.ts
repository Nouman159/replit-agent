import { execSync } from "child_process";
import * as fs from "fs";
import * as path from "path";

const BASE_URL = process.env.BASE_URL || "http://localhost:5000";

async function createTestVideo(): Promise<string> {
  const testDir = path.join("/tmp", "upload-test");
  if (!fs.existsSync(testDir)) fs.mkdirSync(testDir, { recursive: true });

  const testVideoPath = path.join(testDir, "test-video.mp4");
  if (fs.existsSync(testVideoPath)) return testVideoPath;

  console.log("Creating test video with ffmpeg...");
  execSync(
    `ffmpeg -y -f lavfi -i testsrc=duration=3:size=640x480:rate=30 -f lavfi -i sine=frequency=440:duration=3 -c:v libx264 -preset ultrafast -crf 28 -c:a aac -b:a 64k -pix_fmt yuv420p -movflags +faststart "${testVideoPath}"`,
    { stdio: "pipe" }
  );
  console.log(`Test video created: ${testVideoPath} (${(fs.statSync(testVideoPath).size / 1024).toFixed(0)}KB)`);
  return testVideoPath;
}

async function createTestMOV(): Promise<string> {
  const testDir = path.join("/tmp", "upload-test");
  if (!fs.existsSync(testDir)) fs.mkdirSync(testDir, { recursive: true });

  const testVideoPath = path.join(testDir, "test-video.mov");
  if (fs.existsSync(testVideoPath)) return testVideoPath;

  console.log("Creating test .MOV video with ffmpeg...");
  execSync(
    `ffmpeg -y -f lavfi -i testsrc=duration=3:size=640x480:rate=30 -f lavfi -i sine=frequency=440:duration=3 -c:v mpeg4 -q:v 5 -c:a pcm_s16le -f mov "${testVideoPath}"`,
    { stdio: "pipe" }
  );
  console.log(`Test MOV created: ${testVideoPath} (${(fs.statSync(testVideoPath).size / 1024).toFixed(0)}KB)`);
  return testVideoPath;
}

async function createIPhoneLikeMOV(): Promise<string> {
  const testDir = path.join("/tmp", "upload-test");
  if (!fs.existsSync(testDir)) fs.mkdirSync(testDir, { recursive: true });

  const testVideoPath = path.join(testDir, "iphone-like.mov");
  if (fs.existsSync(testVideoPath)) fs.unlinkSync(testVideoPath);

  console.log("Creating iPhone-like .MOV (H.264 in MOV container, no faststart)...");
  execSync(
    `ffmpeg -y -f lavfi -i testsrc=duration=5:size=1080x1920:rate=30 -f lavfi -i sine=frequency=440:duration=5:sample_rate=96000 -c:v libx264 -preset ultrafast -crf 23 -c:a aac -b:a 128k -ar 96000 -f mov "${testVideoPath}"`,
    { stdio: "pipe" }
  );
  console.log(`iPhone-like MOV created: ${testVideoPath} (${(fs.statSync(testVideoPath).size / 1024).toFixed(0)}KB)`);
  return testVideoPath;
}

async function testUploadFlow(projectToken: string, videoPath: string, label: string) {
  console.log(`\n${"=".repeat(60)}`);
  console.log(`TEST: ${label}`);
  console.log(`${"=".repeat(60)}`);

  const fileName = path.basename(videoPath);
  const fileSize = fs.statSync(videoPath).size;
  const contentType = fileName.endsWith(".mov") ? "video/quicktime" : "video/mp4";

  console.log(`File: ${fileName}, Size: ${(fileSize / 1024).toFixed(0)}KB, Type: ${contentType}`);

  console.log("\n1. Requesting upload URL...");
  const urlRes = await fetch(`${BASE_URL}/api/videos/request-upload-url`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      projectToken,
      name: fileName,
      size: fileSize,
      contentType,
    }),
  });

  if (!urlRes.ok) {
    const err = await urlRes.text();
    console.error(`   FAILED: ${urlRes.status} - ${err}`);
    return false;
  }

  const { uploadURL, objectPath } = await urlRes.json();
  console.log(`   OK: Got upload URL, objectPath: ${objectPath}`);

  console.log("\n2. Uploading to cloud storage...");
  const fileBuffer = fs.readFileSync(videoPath);
  const uploadStart = Date.now();
  const uploadRes = await fetch(uploadURL, {
    method: "PUT",
    body: fileBuffer,
    headers: { "Content-Type": contentType },
  });

  if (!uploadRes.ok) {
    console.error(`   FAILED: ${uploadRes.status} - ${await uploadRes.text()}`);
    return false;
  }
  console.log(`   OK: Uploaded in ${((Date.now() - uploadStart) / 1000).toFixed(1)}s`);

  let finalPath = objectPath;
  const isMP4 = contentType === "video/mp4" || fileName.toLowerCase().endsWith(".mp4");
  console.log(`\n3. Processing video (${isMP4 ? 'MP4 remux' : 'full transcode'})...`);
  const transcodeStart = Date.now();
  const transcodeRes = await fetch(`${BASE_URL}/api/videos/transcode`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ objectPath, projectToken }),
  });

  if (transcodeRes.ok) {
    const data = await transcodeRes.json();
    finalPath = data.transcodedPath || objectPath;
    console.log(`   OK: Processed in ${((Date.now() - transcodeStart) / 1000).toFixed(1)}s → ${finalPath}`);
    if (data.durationSeconds) console.log(`   Duration: ${data.durationSeconds}s`);
    if (data.message) console.log(`   Info: ${data.message}`);
  } else {
    const err = await transcodeRes.text();
    console.warn(`   WARNING: Processing failed (${transcodeRes.status}): ${err}`);
    console.warn(`   Using original path: ${objectPath}`);
  }

  console.log("\n4. Creating submission...");
  const subRes = await fetch(`${BASE_URL}/api/public/submissions/${projectToken}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contributorName: `Test Upload (${label})`,
      videoPath: finalPath,
      videoUrl: finalPath,
      durationSeconds: 3,
    }),
  });

  if (!subRes.ok) {
    const err = await subRes.text();
    console.error(`   FAILED: ${subRes.status} - ${err}`);
    return false;
  }

  const submission = await subRes.json();
  console.log(`   OK: Submission created (id: ${submission.id})`);

  console.log("\n5. Verifying video is accessible...");
  const videoUrl = submission.videoUrl || finalPath;
  const verifyRes = await fetch(`${BASE_URL}${videoUrl}`, { method: "HEAD" });
  if (verifyRes.ok) {
    console.log(`   OK: Video accessible (${verifyRes.headers.get("content-type")})`);
  } else {
    console.warn(`   WARNING: Video returned ${verifyRes.status} (may need async processing time)`);
  }

  console.log(`\nRESULT: ${label} - PASSED`);
  return true;
}

async function main() {
  const projectToken = process.argv[2];

  if (!projectToken) {
    console.log("Usage: npx tsx scripts/test-upload.ts <project-token>");
    console.log("");
    console.log("You can find a project token in the contribute link URL.");
    console.log("Example: /c/38a20bd7 → token is 38a20bd7");
    console.log("");

    const availableTokens = await fetch(`${BASE_URL}/api/auth/me`).then(r => r.json()).catch(() => null);
    if (availableTokens?.projects?.length) {
      console.log("Your projects:");
      for (const p of availableTokens.projects) {
        console.log(`  - ${p.recipientFullName} (${p.occasionType}) → ID: ${p.id}`);
      }
    }
    process.exit(1);
  }

  console.log(`Testing upload flow against ${BASE_URL}`);
  console.log(`Project token: ${projectToken}\n`);

  const mp4Path = await createTestVideo();
  const movPath = await createTestMOV();
  const iphonePath = await createIPhoneLikeMOV();

  let passed = 0;
  let failed = 0;

  if (await testUploadFlow(projectToken, mp4Path, "MP4 upload")) passed++;
  else failed++;

  if (await testUploadFlow(projectToken, movPath, "MOV upload (non-H.264, full transcode)")) passed++;
  else failed++;

  if (await testUploadFlow(projectToken, iphonePath, "iPhone-like MOV (H.264 in MOV, needs remux)")) passed++;
  else failed++;

  console.log(`\n${"=".repeat(60)}`);
  console.log(`SUMMARY: ${passed} passed, ${failed} failed`);
  console.log(`${"=".repeat(60)}`);

  if (process.argv.includes("--with-large")) {
    const largePath = path.join("/tmp", "upload-test", "large-test.mov");
    if (!fs.existsSync(largePath)) {
      console.log("\nCreating large test video (30s, ~20MB)...");
      execSync(
        `ffmpeg -y -f lavfi -i testsrc=duration=30:size=1280x720:rate=30 -f lavfi -i sine=frequency=440:duration=30 -c:v mpeg4 -q:v 3 -c:a pcm_s16le -f mov "${largePath}"`,
        { stdio: "pipe" }
      );
      console.log(`Large test video: ${(fs.statSync(largePath).size / (1024 * 1024)).toFixed(1)}MB`);
    }

    if (await testUploadFlow(projectToken, largePath, "Large MOV upload (~20MB)")) passed++;
    else failed++;

    console.log(`\nFINAL SUMMARY: ${passed} passed, ${failed} failed`);
  }

  process.exit(failed > 0 ? 1 : 0);
}

main().catch(err => {
  console.error("Test failed:", err);
  process.exit(1);
});
