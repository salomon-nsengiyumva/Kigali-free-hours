import { z } from 'zod';

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

const busyBlock = z.object({ start_time: time, end_time: time }).strict();

export const planRequest = z
  .object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    start_time: time,
    end_time: time,
    start_point: z.string().min(1).optional(),
    start_coords: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }).optional(),
    end_point: z.string().min(1),
    budget_rwf: z.number().int().min(0).max(1_000_000),
    interests: z.array(z.enum(['culture', 'art', 'food', 'market', 'nature', 'nightlife', 'entertainment'])).min(1).max(4),
    who: z.enum(['solo', 'colleagues', 'family']).default('solo'),
    pace: z.enum(['relaxed', 'balanced', 'active']).default('balanced'),
    food: z.enum(['none', 'vegetarian', 'halal']).default('none'),
    people: z.number().int().min(1).max(20).default(1),
    // Layover mode: the plan must end at the airport at least buffer_min before the flight.
    layover: z.object({ flight_time: time, buffer_min: z.number().int().min(60).max(300) }).strict().optional(),
    lang: z.enum(['en', 'fr', 'rw']).default('en'),
    busy: z.array(busyBlock).max(3).default([]),
    exclude: z.array(z.string().regex(/^[a-z0-9-]+$/)).max(20).default([]),
  })
  .strict()
  .refine((r) => r.start_point || r.start_coords, { message: 'start_point or start_coords required' });

const pid = z.string().regex(/^[a-z0-9-]+$/);
export const editRequest = z.discriminatedUnion('action', [
  z.object({ action: z.literal('remove'), place_id: pid }).strict(),
  z.object({ action: z.literal('move'), place_id: pid, direction: z.enum(['up', 'down']) }).strict(),
  z.object({ action: z.literal('add'), place_id: pid }).strict(),
]);

export const swapRequest = z.object({ place_id: z.string().regex(/^[a-z0-9-]+$/) }).strict();

// AI output (SRS 6.3)
export const aiPlan = z.object({
  title: z.string(),
  summary: z.string(),
  stops: z.array(z.object({ place_id: z.string(), visit_minutes: z.number().int(), reason: z.string() })),
});

const hours = z.tuple([time, time]).nullable();
export const placeSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1),
  category: z.enum(['culture', 'art', 'food', 'market', 'nature', 'nightlife', 'entertainment']),
  tags: z.array(z.string()),
  description: z.string().max(200),
  neighborhood: z.string(),
  lat: z.number().min(-2.1).max(-1.8),
  lng: z.number().min(29.9).max(30.3),
  visit_min: z.number().int().min(15),
  visit_max: z.number().int(),
  price_rwf: z.number().int().min(0),
  budget_level: z.enum(['free', 'low', 'medium', 'high']),
  spend_min_rwf: z.number().int().min(0),
  spend_max_rwf: z.number().int().min(0),
  spend_note: z.string(),
  spend_verified: z.boolean(),
  indoor: z.boolean(),
  suits: z.array(z.enum(['solo', 'colleagues', 'family'])).min(1),
  opening_hours: z.object({ mon: hours, tue: hours, wed: hours, thu: hours, fri: hours, sat: hours, sun: hours }),
  closed_note: z.string(),
  booking_needed: z.boolean(),
  sensitive_site: z.boolean(),
  tip: z.string(),
  phrase_rw: z.string(),
  phrase_en: z.string(),
  // https link, a file under client/public/photos/ (/photos/<id>.jpg), or a photo uploaded in the admin page (/uploads/<id>.jpg)
  image_url: z.string().regex(/^(https:\/\/|\/photos\/|\/uploads\/)/).nullable(),
  google_maps_url: z.string().regex(/^https:\/\//).nullable().optional(),
  // Contact details for the Call / WhatsApp / Order buttons. Leave null until you have checked them.
  phone: z.string().regex(/^\+\d{8,15}$/).nullable().optional(),
  whatsapp: z.string().regex(/^\d{8,15}$/).nullable().optional(),
  order_url: z.string().regex(/^https:\/\//).nullable().optional(),
  verified_at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  active: z.boolean(),
  source_hint: z.string().optional(),
}).refine((p) => p.visit_max >= p.visit_min, { message: 'visit_max < visit_min' })
  .refine((p) => p.spend_max_rwf >= p.spend_min_rwf && p.spend_min_rwf >= p.price_rwf, { message: 'spend range must cover the entry price' })
  .refine((p) => !p.active || p.verified_at, { message: 'active places must have verified_at' });

export const EVENT_CATEGORIES = ['music', 'sport', 'festival', 'comedy', 'culture', 'family', 'other'];
export const eventSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]{3,40}$/),
  title: z.string().trim().min(2).max(120),
  category: z.enum(EVENT_CATEGORIES),
  venue: z.string().trim().min(2).max(120),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  start_time: time,
  end_time: time.nullable(),
  price_rwf: z.number().int().min(0).max(10_000_000).nullable(),
  url: z.string().regex(/^https:\/\//).max(300).nullable(),
  description: z.string().max(300),
  active: z.boolean(),
}).strict();
export const photoUpload = z.object({ data: z.string().min(100).max(3_000_000) }).strict();

// ---- group voting and anonymous usage counters ----
export const voteRequest = z.object({
  voter_id: z.string().regex(/^[A-Za-z0-9_-]{8,40}$/),
  choices: z.record(z.string().regex(/^[a-z0-9-]+$/), z.enum(['yes', 'no'])).refine((c) => Object.keys(c).length <= 12, 'too many choices'),
}).strict();
export const finalizeRequest = z.object({ owner_token: z.string().regex(/^[A-Za-z0-9_-]{16,64}$/) }).strict();
export const TRACK_KINDS = ['maps_click', 'photos_click', 'reserve_click', 'print', 'calendar', 'share', 'event_click', 'poll_open'];
export const trackRequest = z.object({ kind: z.enum(TRACK_KINDS), key: z.string().regex(/^[a-z0-9-]{1,40}$/).optional() }).strict();
