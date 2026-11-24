import Link from "next/link";
import { Mail } from "lucide-react";
import type { GrievanceContact } from "@packetpulse/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/ui/primitives/Card";

// SCR-038 / PRD-045 "Grievance contact". The contact comes from the owner's settings (GRIEVANCE_CONTACT_EMAIL).
// While it is not set the page says so plainly and points to the general contact page instead of showing nothing.
export function GrievancePanel({ contact }: { contact: GrievanceContact | null }) {
  return (
    <Card id="grievance" aria-labelledby="grievance-title">
      <CardHeader>
        <CardTitle id="grievance-title">Grievance contact</CardTitle>
        <CardDescription>If you have a complaint about how your data is handled, write to this person. This is separate from asking for a copy or a deletion above.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2 text-sm">
        {contact ? (
          <>
            {contact.name && <p className="font-medium">{contact.name}</p>}
            <p className="flex items-center gap-2">
              <Mail aria-hidden="true" className="h-4 w-4 text-text-secondary" />
              <a href={`mailto:${contact.email}`} className="underline">{contact.email}</a>
            </p>
            <p className="text-text-secondary">You will get {contact.responseTime}.</p>
          </>
        ) : (
          <p>
            The grievance contact is not set up yet. Until it is, write to us through the{" "}
            <Link href="/contact" className="underline">contact page</Link> and say it is a data complaint.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
