/** "Amir" from "Amir Zhanseitov" (the whole name when it has one word). */
export function firstNameOf(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] || fullName;
}
