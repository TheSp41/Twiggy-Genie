import { NextResponse } from "next/server";
import { getAllergensFromDataset } from "@/lib/dataset";

export async function GET() {
  const allergens = getAllergensFromDataset();
  return NextResponse.json({ allergens });
}