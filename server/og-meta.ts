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
    const occasion = project.occasionType || "Celebration";
    
    // Format: "Add to {Name}'s {Occasion} Video Gift"
    const title = `Add to ${recipientName}'s ${occasion} Video Gift`;
    const description = `Record a video message for ${recipientName}! Join others in creating a memorable video gift.`;
    
    let image = `${baseUrl}${DEFAULT_OG_IMAGE}`;
    let foundImage = false;

    // 1. Top priority: the project's own cover image (user-selected GIF or uploaded image)
    if (project.coverImageUrl) {
      if (project.coverImageUrl.startsWith('http')) {
        image = project.coverImageUrl;
      } else {
        image = `${baseUrl}${project.coverImageUrl.startsWith('/') ? '' : '/'}${project.coverImageUrl}`;
      }
      foundImage = true;
    }

    // 2. For organization projects, use the organization logo
    if (!foundImage && project.organizationId) {
      try {
        const organization = await storage.getOrganization(project.organizationId);
        if (organization?.logoUrl) {
          if (organization.logoUrl.startsWith('http')) {
            image = organization.logoUrl;
          } else {
            image = `${baseUrl}${organization.logoUrl.startsWith('/') ? '' : '/'}${organization.logoUrl}`;
          }
          foundImage = true;
        }
      } catch (e) {
        console.error("Error fetching organization logo for OG image:", e);
      }
    }
    
    // 3. Fallback: Use the default cover photo for the occasion type
    if (!foundImage) {
      try {
        const coverPhoto = await storage.getDefaultCoverPhotoByOccasion(project.occasionType);
        if (coverPhoto?.imageUrl) {
          if (coverPhoto.imageUrl.startsWith('http')) {
            image = coverPhoto.imageUrl;
          } else {
            image = `${baseUrl}${coverPhoto.imageUrl.startsWith('/') ? '' : '/'}${coverPhoto.imageUrl}`;
          }
        }
      } catch (e) {
        console.error("Error fetching cover photo for OG image:", e);
      }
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
  // Remove existing OG and Twitter meta tags to prevent duplicates
  let modifiedHtml = html
    .replace(/<meta\s+property="og:[^"]*"\s+content="[^"]*"\s*\/?>/gi, '')
    .replace(/<meta\s+name="twitter:[^"]*"\s+content="[^"]*"\s*\/?>/gi, '')
    .replace(/<!-- Default Open Graph Meta Tags[^>]*-->/gi, '')
    .replace(/<title>[^<]*<\/title>/gi, '');

  const ogTags = `
    <!-- Dynamic Open Graph Meta Tags -->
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

  return modifiedHtml.replace('</head>', `${ogTags}</head>`);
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
