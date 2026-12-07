import { z } from 'zod';

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(60),
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters').max(100),
  department: z.string().trim().max(60).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const createTaskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Title must be 3-120 characters')
    .max(120, 'Title must be 3-120 characters'),
  description: z.string().trim().max(3000).optional().default(''),
  priority: z.enum(['Low', 'Medium', 'High']).optional().default('Medium'),
  status: z.enum(['Pending', 'In Progress', 'Completed']).optional().default('Pending'),
  dueDate: z.string().nullable().optional(),
  assignedTo: z.string().nullable().optional(),
});

export const updateTaskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Title must be 3-120 characters')
    .max(120, 'Title must be 3-120 characters')
    .optional(),
  description: z.string().trim().max(3000).optional(),
  priority: z.enum(['Low', 'Medium', 'High']).optional(),
  status: z.enum(['Pending', 'In Progress', 'Completed']).optional(),
  dueDate: z.string().nullable().optional(),
  assignedTo: z.string().nullable().optional(),
});

export const updateUserAdminSchema = z.object({
  role: z.enum(['Admin', 'Member']).optional(),
  isActive: z.boolean().optional(),
  department: z.string().trim().max(60).optional(),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  department: z.string().trim().max(60).optional(),
});

export const aiSummarizeSchema = z.object({
  taskId: z.string().optional(),
  title: z.string().trim().optional(),
  description: z.string().trim().min(5, 'Please provide a task description to summarize'),
});
