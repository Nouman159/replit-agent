import { execSync } from "child_process";
import * as fs from "fs";
import * as path from "path";

const BASE_URL = process.env.BASE_URL || "http://localhost:5000";
const TEMP_DIR = "/tmp/video-repair";

if (!fs.existsSync(TEMP_DIR)) fs.mkdirSync(TEMP_DIR, { recursive: true });

async function checkNeedsFix(filePath: string): Promise<{ needsFaststart: boolean; needsAudioFix: boolean; sampleRate: number }> {
  try {
    const output = execSync(
      `ffprobe -v trace "${filePath}" 2>&1 | grep "type:'moov'" | head -1`,
      { encoding: "utf-8", timeout: 10000 }
    ).trim();

    const fileSize = fs.statSync(filePath).size;
    let moovOffset = 0;
    const match = output.match(/sz:\s*\d+\s+(\d+)\s+(\d+)/);
    if (match) {
      moovOffset = parseInt(match[1]);
    }

    const needsFaststart = moovOffset > fileSize * 0.5;

    let sampleRate = 0;
    try {
      const audioInfo = execSync(
        `ffprobe -v error -select_streams a:0 -show_entries stream=sample_rate -of csv=p=0 "${filePath}"`,
        { encoding: "utf-8", timeout: 10000 }
      ).trim();
      sampleRate = parseInt(audioInfo) || 0;
    } catch {}

    const needsAudioFix = sampleRate > 48000;

    return { needsFaststart, needsAudioFix, sampleRate };
  } catch {
    return { needsFaststart: false, needsAudioFix: false, sampleRate: 0 };
  }
}

async function repairVideo(submissionId: string, videoUrl: string): Promise<boolean> {
  const inputPath = path.join(TEMP_DIR, `input_${submissionId}.mp4`);
  const outputPath = path.join(TEMP_DIR, `output_${submissionId}.mp4`);

  try {
    console.log(`  Downloading ${videoUrl}...`);
    const res = await fetch(`${BASE_URL}${videoUrl}`);
    if (!res.ok) {
      console.log(`  SKIP: Can't download (${res.status})`);
      return false;
    }

    const buffer = Buffer.from(await res.arrayBuffer());
    fs.writeFileSync(inputPath, buffer);
    console.log(`  Downloaded: ${(buffer.length / 1024 / 1024).toFixed(1)}MB`);

    const { needsFaststart, needsAudioFix, sampleRate } = await checkNeedsFix(inputPath);

    if (!needsFaststart && !needsAudioFix) {
      console.log(`  OK: Video already has faststart and normal audio (${sampleRate}Hz)`);
      return false;
    }

    console.log(`  NEEDS FIX: faststart=${needsFaststart}, audioFix=${needsAudioFix} (${sampleRate}Hz)`);
    console.log(`  Processing...`);

    const audioArgs = needsAudioFix
      ? `-c:a aac -b:a 128k -ar 48000`
      : `-c:a copy`;

    execSync(
      `ffmpeg -y -i "${inputPath}" -c:v copy ${audioArgs} -movflags +faststart -max_muxing_queue_size 1024 "${outputPath}"`,
      { stdio: "pipe", timeout: 300000 }
    );

    const outputSize = fs.statSync(outputPath).size;
    console.log(`  Processed: ${(outputSize / 1024 / 1024).toFixed(1)}MB`);

    const uploadUrlRes = await fetch(`${BASE_URL}/api/videos/request-upload-url`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        projectToken: "__repair__",
        name: `repaired_${submissionId}.mp4`,
        size: outputSize,
        contentType: "video/mp4",
      }),
    });

    if (!uploadUrlRes.ok) {
      console.log(`  ERROR: Failed to get upload URL`);
      return false;
    }

    const { uploadURL, objectPath } = await uploadUrlRes.json();

    const outputBuffer = fs.readFileSync(outputPath);
    const putRes = await fetch(uploadURL, {
      method: "PUT",
      body: outputBuffer,
      headers: { "Content-Type": "video/mp4" },
    });

    if (!putRes.ok) {
      console.log(`  ERROR: Upload failed`);
      return false;
    }

    console.log(`  Uploaded fixed video to ${objectPath}`);
    console.log(`  Submission ${submissionId}: ${videoUrl} → ${objectPath}`);

    return true;
  } catch (err: any) {
    console.error(`  ERROR: ${err.message}`);
    return false;
  } finally {
    try { if (fs.existsSync(inputPath)) fs.unlinkSync(inputPath); } catch {}
    try { if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath); } catch {}
  }
}

async function main() {
  console.log("Video Repair Tool");
  console.log("=================\n");

  const dryRun = !process.argv.includes("--fix");

  if (dryRun) {
    console.log("DRY RUN mode - checking which videos need repair");
    console.log("Run with --fix to actually repair videos\n");
  }

  const res = await fetch(`${BASE_URL}/api/admin/repair-videos-list`);
  if (!res.ok) {
    console.log("Using direct API to check submissions...");
  }

  const submissions = [
    { id: "98448157-0594-4831-9616-b33b9dbb1789", videoUrl: "/objects/uploads/da25e19d-d2e0-4d00-8690-200474edc88b", name: "a" },
    { id: "72b8dbed-76d1-4ed3-8eb1-928dd56fddf5", videoUrl: "/objects/uploads/3e42dec9-ce50-4b42-8801-ad2cd6e5c45f", name: "b" },
    { id: "d18ac6ff-d15c-4a3d-a992-d7b5f0eae0f8", videoUrl: "/objects/uploads/56d6543c-ad60-41d3-9261-3f6e00275f90", name: "f" },
    { id: "c392127e-67e2-432d-8594-206c0b184fbe", videoUrl: "/objects/uploads/f28648c9-2f7c-468a-88a2-0a0bdd77615b", name: "ser" },
    { id: "d9612ddb-4258-4eb6-bbd3-79f797ec015c", videoUrl: "/objects/uploads/75f90974-efb7-4a39-883d-45ac33dcf63e", name: "k" },
    { id: "5b679794-c085-4c83-ac78-2c4114c14bf2", videoUrl: "/objects/uploads/843dea7a-d23e-4042-bb5d-0566b2eb630c", name: "V" },
    { id: "789858a7-ca72-41b5-a8c8-e10b7f16d85f", videoUrl: "/objects/uploads/f8687e9f-89bc-49b0-9c41-ce044397eb8d", name: "V" },
    { id: "d33b850a-fb44-4c5a-b72f-b4ce0b56c78e", videoUrl: "/objects/uploads/606d04ac-3923-4d34-93c7-cca78e33fbff", name: "V" },
    { id: "1f63c98e-c0f9-400e-9d6b-c72552a07e7d", videoUrl: "/objects/uploads/478394b4-fbe3-40dc-b750-bf78fce589c8", name: "we" },
    { id: "82d75876-bdb4-4609-8e92-b31a8b352b51", videoUrl: "/objects/uploads/c1ed604c-5275-43f9-9435-08507e7b64c1", name: "k" },
    { id: "994f62db-e3b4-491a-bc4f-8ae1eac79097", videoUrl: "/objects/uploads/1a3288d0-9d1d-4427-bdf9-cd9b1b4b15d4", name: "34" },
    { id: "ec9acac0-228f-422e-9704-3125503af761", videoUrl: "/objects/uploads/fe599f53-6ec4-43dd-82e3-86afe856f5d0", name: "adf" },
    { id: "c4f26d10-3033-4c3b-b6f4-3876e022a7e7", videoUrl: "/objects/uploads/61929b17-084e-49ac-95ff-04eabc0605a3", name: "kjb" },
    { id: "51286f00-5025-48b7-ac67-4f1c00f21270", videoUrl: "/objects/uploads/df48aa40-24fd-406a-b6b7-38d9129b3a83", name: "Victor" },
  ];

  let needsRepair = 0;
  let fixed = 0;

  for (const sub of submissions) {
    console.log(`\nChecking: ${sub.name} (${sub.id.substring(0, 8)})`);

    if (dryRun) {
      const inputPath = path.join(TEMP_DIR, `check_${sub.id}.mp4`);
      try {
        const res = await fetch(`${BASE_URL}${sub.videoUrl}`);
        if (!res.ok) {
          console.log(`  SKIP: Can't download (${res.status})`);
          continue;
        }
        const buffer = Buffer.from(await res.arrayBuffer());
        fs.writeFileSync(inputPath, buffer);
        const { needsFaststart, needsAudioFix, sampleRate } = await checkNeedsFix(inputPath);
        if (needsFaststart || needsAudioFix) {
          console.log(`  NEEDS FIX: faststart=${needsFaststart}, audioFix=${needsAudioFix} (${sampleRate}Hz), size=${(buffer.length/1024/1024).toFixed(1)}MB`);
          needsRepair++;
        } else {
          console.log(`  OK: No fix needed (${sampleRate}Hz, ${(buffer.length/1024/1024).toFixed(1)}MB)`);
        }
      } finally {
        try { if (fs.existsSync(inputPath)) fs.unlinkSync(inputPath); } catch {}
      }
    } else {
      if (await repairVideo(sub.id, sub.videoUrl)) {
        fixed++;
      }
    }
  }

  console.log(`\n${"=".repeat(50)}`);
  if (dryRun) {
    console.log(`${needsRepair} videos need repair out of ${submissions.length} checked`);
    if (needsRepair > 0) {
      console.log(`Run with --fix to repair them`);
    }
  } else {
    console.log(`${fixed} videos repaired`);
  }
}

main().catch(err => {
  console.error("Repair failed:", err);
  process.exit(1);
});
