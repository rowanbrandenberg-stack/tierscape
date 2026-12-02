import type { Metadata } from "next";
import { ResetPassword } from "@/components/account/ResetPassword";

export const metadata: Metadata = { title: "Set a new password" };

export default function ResetPage() {
  return <ResetPassword />;
}
