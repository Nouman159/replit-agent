import { z } from 'zod';
import { 
  insertProjectSchema, 
  insertSubmissionSchema, 
  insertInviteeSchema,
  projects,
  submissions,
  invitees,
  profiles,
  promptQuestions,
  adminTasks,
  messageLog
} from './schema';

export const errorSchemas = {
  validation: z.object({
    message: z.string(),
    field: z.string().optional(),
  }),
  notFound: z.object({
    message: z.string(),
  }),
  internal: z.object({
    message: z.string(),
  }),
};

export const api = {
  // Public / Token based
  public: {
    getProjectByToken: {
      method: 'GET' as const,
      path: '/api/public/projects/:token',
      responses: {
        200: z.object({
          project: z.custom<typeof projects.$inferSelect>(),
          questions: z.array(z.custom<typeof promptQuestions.$inferSelect>()),
          ownerName: z.string(),
        }),
        404: errorSchemas.notFound,
      },
    },
    submitVideo: {
      method: 'POST' as const,
      path: '/api/public/submissions/:token',
      input: insertSubmissionSchema.extend({
        fileType: z.string().optional(), // For upload
      }),
      responses: {
        201: z.custom<typeof submissions.$inferSelect>(),
        400: errorSchemas.validation,
      },
    },
  },
  // Owner
  projects: {
    create: {
      method: 'POST' as const,
      path: '/api/projects',
      input: insertProjectSchema.extend({
        ownerEmail: z.string().email().optional().or(z.literal("")),
      }),
      responses: {
        201: z.custom<typeof projects.$inferSelect>(),
      },
    },
    get: {
      method: 'GET' as const,
      path: '/api/projects/:id',
      responses: {
        200: z.custom<typeof projects.$inferSelect & { 
          submissions: (typeof submissions.$inferSelect)[],
          invitees: (typeof invitees.$inferSelect)[] 
        }>(),
        404: errorSchemas.notFound,
      },
    },
    addInvitee: {
      method: 'POST' as const,
      path: '/api/projects/:id/invitees',
      input: insertInviteeSchema,
      responses: {
        201: z.custom<typeof invitees.$inferSelect>(),
      },
    },
  },
  // Admin
  admin: {
    listProjects: {
      method: 'GET' as const,
      path: '/api/admin/projects',
      responses: {
        200: z.array(z.custom<typeof projects.$inferSelect & { owner: typeof profiles.$inferSelect }>()),
      },
    },
    getTasks: {
      method: 'GET' as const,
      path: '/api/admin/tasks',
      responses: {
        200: z.array(z.custom<typeof adminTasks.$inferSelect>()),
      },
    },
  },
};

export function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = path;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (url.includes(`:${key}`)) {
        url = url.replace(`:${key}`, String(value));
      }
    });
  }
  return url;
}
