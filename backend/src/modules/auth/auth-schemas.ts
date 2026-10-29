import { z } from 'zod';

const email = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address')).pipe(z.string().max(254));
const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must be at most 128 characters');

export const RegisterSchema = z
  .object({
    fullName: z.string().trim().min(1, 'Full name is required').max(120),
    email,
    password,
    role: z.enum(['student', 'company'], { message: 'Choose student or company' }),
    companyName: z.string().trim().max(120).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.role === 'company' && !value.companyName) {
      ctx.addIssue({ code: 'custom', path: ['companyName'], message: 'Company name is required' });
    }
  });

export const LoginSchema = z.object({
  email,
  password: z.string().min(1, 'Password is required').max(128),
});

export const ChangePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password').max(128),
    newPassword: password,
  })
  .refine((value) => value.newPassword !== value.currentPassword, {
    path: ['newPassword'],
    message: 'Choose a password different from the current one',
  });

export type RegisterInput = z.infer<typeof RegisterSchema>;
export type LoginInput = z.infer<typeof LoginSchema>;
export type ChangePasswordInput = z.infer<typeof ChangePasswordSchema>;
