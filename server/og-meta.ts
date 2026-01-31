import { storage } from "./storage";

interface OGMeta {
  title: string;
  description: string;
  image: string | null;
  url: string;
}

const DEFAULT_OG_IMAGE = "/og-default.png";

export async function getContributorPageOGMeta(token: string, baseUrl: string): Promise<OGMeta | null> {
  try {
    const project = await storage.getProjectByToken(token);
    if (!project) {
      return null;
    }

    const recipientName = project.recipientFullName || "Someone Special";
    const occasion = project.occasionType || "celebration";
    
    const title = `Add to ${recipientName}'s ${occasion} video gift`;
    const description = `Record a video message for ${recipientName}! Join others in creating a memorable video gift.`;
    
    let image = `${baseUrl}${DEFAULT_OG_IMAGE}`;
    
    try {
      const submissions = await storage.getSubmissions(project.id);
      const firstWithThumbnail = submissions.find(s => s.thumbnailUrl);
      if (firstWithThumbnail?.thumbnailUrl) {
        if (firstWithThumbnail.thumbnailUrl.startsWith('http')) {
          image = firstWithThumbnail.thumbnailUrl;
        } else {
          image = `${baseUrl}${firstWithThumbnail.thumbnailUrl.startsWith('/') ? '' : '/'}${firstWithThumbnail.thumbnailUrl}`;
        }
      }
    } catch (e) {
      console.error("Error fetching submissions for OG image:", e);
    }

    return {
      title,
      description,
      image,
      url: `${baseUrl}/c/${token}`,
    };
  } catch (error) {
    console.error("Error fetching OG meta for contributor page:", error);
    return null;
  }
}

export function injectOGMetaTags(html: string, meta: OGMeta): string {
  const ogTags = `
    <!-- Open Graph Meta Tags -->
    <meta property="og:type" content="website" />
    <meta property="og:title" content="${escapeHtml(meta.title)}" />
    <meta property="og:description" content="${escapeHtml(meta.description)}" />
    <meta property="og:url" content="${escapeHtml(meta.url)}" />
    ${meta.image ? `<meta property="og:image" content="${escapeHtml(meta.image)}" />` : ''}
    ${meta.image ? `<meta property="og:image:width" content="1200" />` : ''}
    ${meta.image ? `<meta property="og:image:height" content="630" />` : ''}
    
    <!-- Twitter Card Meta Tags -->
    <meta name="twitter:card" content="${meta.image ? 'summary_large_image' : 'summary'}" />
    <meta name="twitter:title" content="${escapeHtml(meta.title)}" />
    <meta name="twitter:description" content="${escapeHtml(meta.description)}" />
    ${meta.image ? `<meta name="twitter:image" content="${escapeHtml(meta.image)}" />` : ''}
    
    <title>${escapeHtml(meta.title)}</title>
  `;

  return html.replace('</head>', `${ogTags}</head>`);
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function extractContributorToken(url: string): string | null {
  const match = url.match(/^\/c\/([a-zA-Z0-9]+)/);
  return match ? match[1] : null;
}
