import { redirect } from "next/navigation";
import { getServerSession } from "@/src/modules/auth/cookie";

export default async function HomePage() {
  const session = await getServerSession();
  if (session) {
    redirect("/dashboard");
  }
  redirect("/login");
}
