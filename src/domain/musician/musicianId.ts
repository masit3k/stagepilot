import { toIdSlug } from "../ids/slug.js";

/**
 * R3: id muzikanta je slug „příjmení jméno". Vzniká jednou při založení a dál
 * se nemění ani při přejmenování, protože na něj odkazují sestavy kapel,
 * projekty a kontakty.
 */
export function deriveMusicianId(firstName: string, lastName: string): string {
  return toIdSlug(`${lastName.trim()} ${firstName.trim()}`);
}
