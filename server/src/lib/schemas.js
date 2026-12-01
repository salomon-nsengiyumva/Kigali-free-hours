import { z } from 'zod';

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

export const planRequest = z
  .object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    start_time: time,
    end_time: time,
    start_point: z.string().min(1).optional(),
    start_coords: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }).optional(),
    end_point: z.string().min(1),
    budget: z.enum(['free', 'low', 'medium', 'high']),
    interests: z.array(z.enum(['culture', 'art', 'food', 'market', 'nature', 'nightlife'])).min(1).max(4),
  })
  .strict()
  .refine((r) => r.start_point || r.start_coords, { message: 'start_point or start_coords required' });

// AI output (SRS 6.3)
export const aiPlan = z.object({
  title: z.string(),
  summary: z.string(),
  stops: z.array(z.object({ place_id: z.string(), visit_minutes: z.number().int(), reason: z.string() })),
});
