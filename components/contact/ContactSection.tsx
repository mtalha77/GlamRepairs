import Glass from "@/components/design/Glass";
import Image from "next/image";
import Link from "next/link";
import { ChatIcon, PhoneIcon } from "@/components/ui/ContactIcons";

import ContactForm from "@/components/contact/ContactForm";
import OwnershipBlock from "@/components/legal/OwnershipBlock";
import { contactReachOut } from "@/components/contact/contactContent";
import { SITE } from "@/lib/seo/site";

export default function ContactSection() {
  return (
    <section className="section-y w-full overflow-x-hidden">
      <div className="content-wrap">
        {/* HANDOVER-89: a level 1 panel with the form on a level 2 card. */}
        <Glass level={1} className="w-full min-w-0 p-6 sm:p-8 lg:p-12">
          <div className="grid w-full min-w-0 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,34rem)] lg:items-start lg:gap-12 xl:gap-16">
            <div className="min-w-0 max-w-xl">
              <h2 className="type-heading text-brand-ink">
                {contactReachOut.title}
              </h2>
              <p className="type-lead mt-4 max-w-md text-brand-gray">
                {contactReachOut.description}
              </p>

              <div className="mt-8 flex min-w-0 items-start gap-4 sm:items-center">
                <Image
                  src={contactReachOut.emailIcon}
                  alt=""
                  width={41}
                  height={41}
                  className="size-10 shrink-0 object-contain"
                />
                <Link
                  href={contactReachOut.emailHref}
                  className="type-card-title inline-flex min-h-12 min-w-0 items-center break-all text-brand-ink transition-opacity hover:opacity-80"
                >
                  {contactReachOut.emailDisplay}
                </Link>
              </div>

              {/* HOTFIX-8 — the phone number, at the same visual weight as
                  the email. Two separate actions rather than one: `tel:`
                  often does nothing on desktop, and in Pakistan a labelled
                  "WhatsApp" link converts better than a bare number because
                  it says which channel we actually answer. Both derive from
                  SITE.phone, the number the Google Business Profile lists. */}
              <div className="mt-6 flex min-w-0 flex-wrap items-center gap-2">
                <a
                  href={`tel:${SITE.phone.e164}`}
                  className="btn-ghost"
                >
                  <PhoneIcon />
                  Call us
                </a>
                <a
                  href={`https://wa.me/${SITE.phone.digits}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-ghost"
                >
                  <ChatIcon />
                  WhatsApp
                </a>
              </div>

              {/* Handover 75 Part 2: owner and registered address, from BUSINESS. */}
              <OwnershipBlock className="glass-flat mt-8 max-w-md rounded-3xl" />
            </div>

            <Glass level={2} className="min-w-0 w-full p-6 sm:p-8">
              <ContactForm />
            </Glass>
          </div>
        </Glass>
      </div>
    </section>
  );
}
