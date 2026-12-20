// shadcn's class merger: joins class names and lets a later Tailwind class win over a
// conflicting earlier one (cn('px-2', 'px-4') gives 'px-4').
export { cn } from 'cn';
