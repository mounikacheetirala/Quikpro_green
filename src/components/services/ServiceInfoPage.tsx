import type { ReactNode } from "react";
import { Link } from "react-router-dom";

export interface ServiceInfoSection {
  title: string;
  content: ReactNode;
}

export function ServiceInfoPage({ eyebrow, title, intro, sections }: {
  eyebrow: string;
  title: string;
  intro: string;
  sections: ServiceInfoSection[];
}) {
  return <>
    <style>{`
      .qp-info-page{min-height:calc(100vh - 72px);background:#fff;color:#17171c;font-family:Geist,Inter,system-ui,sans-serif;padding:clamp(32px,4vw,56px) var(--qp-edge,24px);box-sizing:border-box}
      .qp-info-page__inner{width:100%;margin:0}
      .qp-info-page__eyebrow{margin:0 0 12px;color:#02464f;font-size:13px;font-weight:650;letter-spacing:.12em;text-transform:uppercase}
      .qp-info-page h1{max-width:760px;margin:0;font-size:clamp(34px,4.5vw,58px);font-weight:620;letter-spacing:-.045em;line-height:1.03}
      .qp-info-page__intro{max-width:760px;margin:16px 0 32px;color:#62626b;font-size:clamp(16px,1.8vw,19px);line-height:1.7}
      .qp-info-page__grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,330px),1fr));gap:18px}
      .qp-info-page article{padding:26px;border:1px solid #e5e1e8;border-radius:16px;background:#fff}
      .qp-info-page h2{margin:0 0 10px;color:#17171c;font-size:20px;font-weight:620}
      .qp-info-page article p,.qp-info-page article li{color:#62626b;line-height:1.7}
      .qp-info-page article p{margin:0}.qp-info-page article ul{margin:0;padding-left:20px}
      .qp-info-page a{color:#02464f;font-weight:600}
      .qp-info-page__help{margin-top:28px;padding:22px 26px;border-left:4px solid #02464f;background:#f7f4f8;border-radius:0 14px 14px 0}
      @media(max-width:720px){.qp-info-page__grid{grid-template-columns:1fr}}
    `}</style>
    <main className="qp-info-page">
      <div className="qp-info-page__inner">
        <p className="qp-info-page__eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p className="qp-info-page__intro">{intro}</p>
        <div className="qp-info-page__grid">
          {sections.map(section => <article key={section.title}><h2>{section.title}</h2>{section.content}</article>)}
        </div>
        <div className="qp-info-page__help">Need help with a booking? <Link to="/support/tickets">Open QuikPro support</Link>.</div>
      </div>
    </main>
  </>;
}
