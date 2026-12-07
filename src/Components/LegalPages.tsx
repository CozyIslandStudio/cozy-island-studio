import { useEffect, useState } from "react";
import type { ReactNode } from "react";

const pages = [
  { id: "terms", title: "Terms of Use" },
  { id: "privacy", title: "Privacy Policy" },
  { id: "privacy-rights", title: "Privacy Rights (GDPR & CCPA)" },
  { id: "copyright", title: "Copyright & Intellectual Property Notice" },
  { id: "fan-content", title: "Game Disclaimer / Fan Content Policy" },
  { id: "contact", title: "Contact & DMCA Notice" },
] as const;

type LegalPageId = typeof pages[number]["id"];

function currentPage(): LegalPageId | null {
  const hash = window.location.hash;
  return pages.find((page) => hash === `#legal/${page.id}`)?.id ?? null;
}

function useLegalPage() {
  const [page, setPage] = useState(currentPage);
  useEffect(() => {
    const updatePage = () => setPage(currentPage());
    window.addEventListener("hashchange", updatePage);
    return () => window.removeEventListener("hashchange", updatePage);
  }, []);
  return page;
}

function LegalFooter() {
  return (
    <footer className="studio-home-footer">
      <nav aria-label="Legal and contact">
        {pages.filter((page) => page.id !== "privacy-rights").map((page) => <a key={page.id} href={`#legal/${page.id}`}>{page.title}</a>)}
      </nav>
      <p>© 2026 Cozy Island Studio. Animal Crossing and Stardew Valley are trademarks and properties of their respective owners. Cozy Island Studio is an independent fan-made companion application.</p>
    </footer>
  );
}

function LegalPage({ page, onOpenFeedback }: { page: LegalPageId; onOpenFeedback: () => void }) {
  return (
    <section className="legal-page">
      <article className="legal-content">
        <a className="legal-back" href={page === "privacy-rights" ? "#legal/privacy" : "#"}>
          ← {page === "privacy-rights" ? "Back to Privacy Policy" : "Back to studio home"}
        </a>
        {page === "terms" && (
          <>
            <h1>Terms of Use</h1>
            <p>Last Updated: December 2026</p>
            <p>By accessing or using Cozy Island Studio, you agree to these Terms of Use.</p>
            <h2>Use of the Service</h2>
            <p>Cozy Island Studio is intended as a companion planning and organization tool for supported games. Users agree to use the service responsibly and in accordance with applicable laws.</p>
            <h2>User Content</h2>
            <p>Any content you create within Cozy Island Studio remains your property. By submitting content through the platform, you grant Cozy Island Studio permission to store and display that content as necessary to operate the service.</p>
            <h2>Prohibited Conduct</h2>
            <p>Users may not:</p>
            <ul>
              <li>Attempt to disrupt or compromise the service</li>
              <li>Upload malicious software</li>
              <li>Submit unlawful or harmful content</li>
              <li>Impersonate others</li>
              <li>Exploit vulnerabilities in the platform</li>
            </ul>
            <h2>Availability</h2>
            <p>Features and services may change, be modified, or be removed at any time without notice.</p>
            <h2>Limitation of Liability</h2>
            <p>Cozy Island Studio is provided &quot;as is&quot; without warranties of any kind. The creators of Cozy Island Studio shall not be liable for any damages arising from the use or inability to use the service.</p>
            <h2>Changes</h2>
            <p>These terms may be updated periodically. Continued use of the service constitutes acceptance of revised terms.</p>
          </>
        )}
        {page === "privacy" && (
          <>
            <h1>Privacy Policy</h1>
            <p>Last Updated: December 2026</p>
            <p>Welcome to Cozy Island Studio.</p>
            <p>Your privacy is important to us. This Privacy Policy explains what information is collected, how it is used, and the choices available to you.</p>
            <h2>Information We Collect</h2>
            <h3>Account Information</h3>
            <p>If you create an account, we may collect:</p>
            <ul><li>Email address</li><li>Account identifier</li><li>Profile information you choose to provide</li></ul>
            <h3>User Content</h3>
            <p>We may store information you create within Cozy Island Studio, including:</p>
            <ul><li>Island plans</li><li>Farm plans</li><li>Notes and journal entries</li><li>Progress trackers</li><li>Custom designs and layouts</li><li>Feedback submissions</li></ul>
            <h3>Device Storage</h3>
            <p>If you choose not to create an account, your data may be stored locally on your device using browser storage technologies. Locally stored data remains on the device where it was created and is not transferred to other devices.</p>
            <h2>How We Use Information</h2>
            <p>We use collected information solely to:</p>
            <ul><li>Provide application features</li><li>Save your progress</li><li>Synchronize content across devices when logged in</li><li>Improve the functionality of Cozy Island Studio</li><li>Respond to feedback and support requests</li></ul>
            <h2>Data Sharing</h2>
            <p>Cozy Island Studio does not sell personal information. User data is not shared with third parties except when necessary to operate application services, comply with legal obligations, or protect the security and integrity of the platform.</p>
            <h2>Data Security</h2>
            <p>Reasonable measures are taken to protect user information; however, no online service can guarantee absolute security.</p>
            <h2>Children&apos;s Privacy</h2>
            <p>Cozy Island Studio is not directed toward children under 13 years of age. We do not knowingly collect personal information from children.</p>
            <h2>Privacy Rights (GDPR &amp; CCPA)</h2>
            <p>Cozy Island Studio is committed to respecting user privacy and complying with applicable data protection laws, including the General Data Protection Regulation (GDPR) and the California Consumer Privacy Act (CCPA/CPRA), where applicable. <a href="#legal/privacy-rights">Read about your privacy rights.</a></p>
            <h2>Your Rights &amp; Data Deletion</h2>
            <p>You are always in control of your information.</p>
            <h3>Accessing Your Data</h3>
            <p>Users may request a copy of any account information or data stored by Cozy Island Studio that is associated with their account.</p>
            <h3>Correcting Information</h3>
            <p>If any personal information is inaccurate or outdated, users may request that it be corrected.</p>
            <h3>Requesting Data Deletion</h3>
            <p>Users may request the deletion of their account and any associated personal data stored by Cozy Island Studio.</p>
            <p>Upon verification of the request:</p>
            <ul>
              <li>Account information will be permanently removed.</li>
              <li>Stored user-generated content associated with the account will be deleted where technically feasible.</li>
              <li>Access to deleted data cannot be restored.</li>
            </ul>
            <p>Please note that certain records may be retained for a limited period when required for security, fraud prevention, legal compliance, or operational purposes.</p>
            <h3>Local Device Storage</h3>
            <p>If you are using Cozy Island Studio without an account, your data is stored locally on your device. You may delete this information at any time by clearing your browser&apos;s site data or using any built-in data reset tools provided by the application.</p>
            <h3>How to Submit a Request</h3>
            <p>To request access to your data, corrections, or account deletion, please contact us through the <a href="#legal/contact">Contact or Feedback section</a> of Cozy Island Studio.</p>
            <p>We will review and respond to requests within a reasonable timeframe.</p>
            <h2>Contact</h2>
            <p>Questions regarding this Privacy Policy may be submitted through the Contact or Feedback section of the application.</p>
          </>
        )}
        {page === "privacy-rights" && (
          <>
            <h1>Privacy Rights (GDPR &amp; CCPA)</h1>
            <p>Depending on your location, you may have additional rights regarding your personal information.</p>
            <h2>European Economic Area (GDPR)</h2>
            <p>If you are located in the European Economic Area (EEA), United Kingdom, or other regions with similar privacy laws, you may have the right to:</p>
            <ul>
              <li>Request access to the personal data we hold about you.</li>
              <li>Request correction of inaccurate or incomplete information.</li>
              <li>Request deletion of your personal data (&quot;Right to be Forgotten&quot;).</li>
              <li>Request restriction of processing under certain circumstances.</li>
              <li>Object to the processing of your personal data.</li>
              <li>Request a copy of your data in a portable format where technically feasible.</li>
              <li>Withdraw consent for processing when processing is based on consent.</li>
            </ul>
            <h2>California Residents (CCPA/CPRA)</h2>
            <p>If you are a California resident, you may have the right to:</p>
            <ul>
              <li>Know what personal information has been collected about you.</li>
              <li>Request access to the personal information we hold.</li>
              <li>Request deletion of personal information, subject to legal exceptions.</li>
              <li>Request correction of inaccurate personal information.</li>
              <li>Be free from discrimination for exercising your privacy rights.</li>
            </ul>
            <h2>Sale or Sharing of Information</h2>
            <p>Cozy Island Studio does not sell, rent, trade, or share personal information with third parties for advertising or marketing purposes.</p>
            <h2>Exercising Your Rights</h2>
            <p>To exercise any privacy rights described in this policy, submit a request through the <a href="#legal/contact">Contact or Feedback section</a> of Cozy Island Studio.</p>
            <p>We may need to verify your identity before processing certain requests to protect the security of user accounts and information.</p>
            <p>We will respond to requests within the timeframes required by applicable law.</p>
            <h2>Complaints</h2>
            <p>If you believe your privacy rights have been violated, you may have the right to file a complaint with your local data protection authority or regulatory agency.</p>
          </>
        )}
        {page === "copyright" && (
          <>
            <h1>Copyright Notice</h1>
            <p>© 2026 Cozy Island Studio. All Rights Reserved.</p>
            <p>Unless otherwise noted, all original website content, designs, layouts, branding, graphics, code, documentation, and written materials associated with Cozy Island Studio are the intellectual property of their respective creators.</p>
            <p>Users may not reproduce, distribute, modify, or commercially exploit original Cozy Island Studio content without permission.</p>
            <p>User-created content remains the property of the user.</p>
            <p>This notice does not claim ownership of third-party trademarks, game assets, characters, or intellectual property referenced within the application.</p>
          </>
        )}
        {page === "fan-content" && (
          <>
            <h1>Fan Content Disclaimer</h1>
            <p>Cozy Island Studio is an independent fan-made companion application.</p>
            <p>Cozy Island Studio is not affiliated with, endorsed by, sponsored by, or officially connected with Nintendo Co., Ltd., ConcernedApe LLC, or any other game developer, publisher, or rights holder.</p>
            <p>All game titles, character names, item names, trademarks, logos, and related intellectual property remain the property of their respective owners.</p>
            <p>Cozy Island Studio exists solely as a planning, organization, and creative companion tool intended to enhance players&apos; enjoyment of their games.</p>
            <p>No claim of ownership is made over any third-party intellectual property referenced within the application.</p>
          </>
        )}
        {page === "contact" && (
          <>
            <h1>Contact &amp; Copyright Concerns</h1>
            <p>If you believe any content available through Cozy Island Studio infringes upon your copyright or intellectual property rights, please contact us with the following information:</p>
            <ul><li>Your contact information</li><li>Identification of the copyrighted work</li><li>Description of the material in question</li><li>A statement that you believe the use is unauthorized</li></ul>
            <p>We will review all legitimate requests and take appropriate action when necessary.</p>
            <p>For support, feedback, bug reports, or legal inquiries, please use the Contact or Feedback section available within the application.</p>
            <button type="button" className="legal-feedback" onClick={onOpenFeedback}>Send feedback</button>
          </>
        )}
      </article>
    </section>
  );
}

export default function LegalHome({ children, onOpenFeedback }: { children: ReactNode; onOpenFeedback: () => void }) {
  const page = useLegalPage();
  if (page) return <LegalPage page={page} onOpenFeedback={onOpenFeedback} />;
  return <div className="studio-home">{children}<LegalFooter /></div>;
}
