import { waLink } from '../lib/utils.js';

export default function ContactButtons({ s }) {
  return (
    <div className="row">
      {s.whatsapp && <a className="b c1" href={`tel:${s.whatsapp}`}>📞 Call</a>}
      {s.whatsapp && <a className="b c2" href={waLink(s.whatsapp)} target="_blank" rel="noopener noreferrer">💬 Student</a>}
      {s.guardian && <a className="b c1" href={`tel:${s.guardian}`}>📞 Guardian</a>}
      {s.guardian && <a className="b c2" href={waLink(s.guardian)} target="_blank" rel="noopener noreferrer">💬 Guardian</a>}
    </div>
  );
}
