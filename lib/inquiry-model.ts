import { z } from 'zod';

export const inquirySchema = z.object({
  requestKey: z.uuid(), kind: z.enum(['contact', 'volunteer', 'corporate', 'sponsorship']),
  name: z.string().trim().min(2).max(100), email: z.email().max(200),
  phone: z.string().max(30).default(''), message: z.string().trim().max(5000).default(''),
  organisation: z.string().max(150).default(''), city: z.string().max(100).default(''),
  interest: z.string().max(150).default(''), availability: z.string().max(100).default(''),
  children: z.number().int().min(1).max(50).optional(),
  consent: z.literal(true), website: z.string().max(200).default('')
}).superRefine((data, ctx) => {
  if (data.kind === 'sponsorship' && data.children === undefined)
    ctx.addIssue({ code: 'custom', path: ['children'], message: 'Choose how many children you would like to support.' });
  if (data.kind !== 'sponsorship' && data.message.length < 10)
    ctx.addIssue({ code: 'custom', path: ['message'], message: 'Include a message of at least 10 characters.' });
  if (data.kind !== 'sponsorship' && data.children !== undefined)
    ctx.addIssue({ code: 'custom', path: ['children'], message: 'Child sponsorship requires a sponsorship request.' });
});

export const matchingInquiry = (a: Record<string, unknown>, b: Record<string, unknown>) =>
  ['kind', 'name', 'email', 'phone', 'message', 'organisation', 'city', 'interest', 'availability', 'children'].every(k => a[k] === b[k]);

export function inquiryMailLines(data: z.infer<typeof inquirySchema>, reference: string) {
  return [`Reference: ${reference}`, `Name: ${data.name}`, `Email: ${data.email}`,
    ...(data.phone ? [`Phone: ${data.phone}`] : []),
    ...(data.kind === 'sponsorship' ? [`Monthly child sponsorship request: ${data.children} ${data.children === 1 ? 'child' : 'children'}`] : []), data.message];
}
