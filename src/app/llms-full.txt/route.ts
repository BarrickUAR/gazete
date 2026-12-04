import { buildLlms, textHeaders } from "@/lib/llms";

export const revalidate = 300;

export async function GET() {
  return new Response(await buildLlms(true), { headers: textHeaders });
}
