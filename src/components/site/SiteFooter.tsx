import { contact, siteMeta } from "@/content/site";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer-cluster" data-reveal>
        <div className="site-footer-contact">
          <a href={`mailto:${contact.email}`}>{contact.email}</a>
        </div>
        <div className="site-footer-social">
          <a
            href={contact.instagram}
            target="_blank"
            rel="noopener noreferrer"
          >
            Instagram
          </a>
        </div>
      </div>
      <p className="site-footer-copy" data-reveal>©{siteMeta.copyrightYear} TAAMWORKS</p>
    </footer>
  );
}
