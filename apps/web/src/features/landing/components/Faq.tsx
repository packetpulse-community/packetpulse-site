import Link from "next/link";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/shared/ui/primitives/Accordion";

// Answers state only what is true today. Labs, skill verification and jobs are marked as not available yet, and the
// fee answer appears only while the draft Fees page is switched on (flag pages.fees).
function items(showFees: boolean) {
  return [
    {
      question: "What is PacketPulse?",
      answer:
        "An engineering community and career platform for network, security and cloud engineers. It connects learning, hands-on practice, verified skills and opportunity, so that what you can do is visible and believable.",
    },
    {
      question: "What can I do today?",
      answer:
        "Read guides, watch recorded sessions, take quizzes that issue certificates, ask and answer questions in the forums, and use the network tools. Labs, skill verification and jobs are being built; each one says \"not available yet\" until it is ready.",
    },
    {
      question: "How do I join?",
      answer:
        "Choose Join, give your email and confirm it with the 6-digit code we send. Then tell us whether you are a Fresher or Experienced and fill in a few details. An admin may need to approve a new account before everything opens.",
    },
    ...(showFees
      ? [
          {
            question: "Is there a fee?",
            answer:
              "Some roles may carry a placement fee. It is charged only after you join a company, never for screening or forwarding. The Fees page explains it in full; it is a draft for now.",
          },
        ]
      : []),
  ];
}

export function Faq({ showFees }: { showFees: boolean }) {
  return (
    <section aria-labelledby="faq-title" className="container py-16">
      <div className="mb-8 flex flex-col gap-2">
        <h2 id="faq-title" className="text-section text-text">
          Questions
        </h2>
      </div>
      <Accordion type="single" collapsible className="max-w-3xl divide-y divide-border">
        {items(showFees).map((item, index) => (
          <AccordionItem key={item.question} value={`item-${index}`}>
            <AccordionTrigger>{item.question}</AccordionTrigger>
            <AccordionContent>{item.answer}</AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
      <p className="mt-8 text-small text-text-secondary">
        Something else?{" "}
        <Link href="/contact" className="font-medium text-grove-brand-text underline underline-offset-4">
          Contact us
        </Link>
        .
      </p>
    </section>
  );
}
