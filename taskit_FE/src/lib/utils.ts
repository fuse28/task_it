import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Must stay identical to `slugify` in the backend (taskit_BE/task_it/src/common/slug.ts). */
export const slugify = (str: string) => {
  return str
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-");
};

/**
 * URL of a project page, e.g. /projects/website-12/tasks. The id keeps two projects with the same
 * name apart; the name part is only for readability.
 */
export function projectPath(project: { id: number; name: string }, page = "tasks") {
  const name = slugify(project.name);
  return `/projects/${name ? `${name}-${project.id}` : project.id}/${page}`;
}
