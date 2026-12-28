/**
 * Project URLs look like /projects/website-12: a readable slug of the name plus the project id.
 * The id keeps two projects with the same name apart. Both functions must stay identical to the
 * frontend's (taskit_FE/src/lib/utils.ts), or project pages will not be found.
 */
export const slugify = (value: string) =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/\s+/g, '-');

export const projectSlug = (project: { id: number; name: string }) => {
  const name = slugify(project.name);
  return name ? `${name}-${project.id}` : String(project.id);
};
