import { z } from 'zod'
export const types = ['report', 'volunteer', 'observation', 'project'] as const
export const submission = z
  .object({
    kind: z.enum(types),
    location: z.string().trim().min(2).max(150),
    details: z.string().trim().min(10).max(2500),
    category: z.string().trim().min(1).max(120),
    email: z.string().trim().email().max(254).optional(),
    name: z.string().trim().min(2).max(130).optional(),
    organisation: z.string().trim().min(2).max(150).optional(),
    url: z
      .string()
      .url()
      .max(500)
      .regex(/^https:\/\//)
      .optional(),
    image: z.string().max(2800000).optional(),
  })
  .strict()
  .superRefine((v, c) => {
    if ((v.kind === 'project' || v.kind === 'volunteer') && (!v.name || !v.email))
      c.addIssue({ code: 'custom', message: 'A name and contact email are required.' })
    if (v.kind === 'project' && (!v.url || !v.organisation))
      c.addIssue({ code: 'custom', message: 'Include an organisation and HTTPS page.' })
    if (v.image && !['report', 'observation'].includes(v.kind))
      c.addIssue({ code: 'custom', message: 'Unexpected attachment.' })
  })
export function decodeImage(src: string) {
  if (!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(src)) throw Error('Invalid JPEG')
  const bytes = Uint8Array.from(atob(src.slice(23)), (c) => c.charCodeAt(0))
  if (
    bytes.length > 2097152 ||
    bytes.length < 64 ||
    bytes[0] !== 255 ||
    bytes[1] !== 216 ||
    bytes[2] !== 255 ||
    bytes.at(-2) !== 255 ||
    bytes.at(-1) !== 217
  )
    throw Error('Invalid JPEG')
  return bytes
}
export const receipt = z.string().uuid()
export const decision = z.object({ id: receipt, status: z.enum(['verified', 'rejected']) })
