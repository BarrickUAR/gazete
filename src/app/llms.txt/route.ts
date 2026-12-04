import { buildLlms, textHeaders } from "@/lib/llms";

export const revalidate = 300;

export async function GET() {
  return new Response(await buildLlms(false), { headers: textHeaders });
}
