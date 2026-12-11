import { useId } from 'react';
import { ArrowUpRight } from 'lucide-react';

interface Props {
  wishes: number;
  products: number;
  rooms: number;
  onWishlist: () => void;
  onProducts: () => void;
}

export function ArchitectureHero({ wishes, products, rooms, onWishlist, onProducts }: Props) {
  const id = useId().replace(/:/g, '');
  const paint = (name: string) => `url(#${id}-${name})`;
  return (
    <section className="architecture-hero lg:col-span-6" aria-label="Inspiração arquitetônica da casa">
      <div className="architecture-atmosphere">
        <svg className="architecture-house-vector" viewBox="0 0 600 430" role="img" aria-label="Casa brasileira tradicional com varanda, jardim e rua animada">
          <defs>
            <linearGradient id={id + '-wall'} x1="0" y1="0" x2="1" y2="1">
              <stop stopColor="var(--house-wall-light)" /><stop offset="1" stopColor="var(--house-wall)" />
            </linearGradient>
            <linearGradient id={id + '-side'} x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="var(--house-side)" /><stop offset="1" stopColor="var(--house-wall)" />
            </linearGradient>
            <linearGradient id={id + '-glass'} x1="0" y1="0" x2="1" y2="1">
              <stop stopColor="var(--house-glass)" /><stop offset=".55" stopColor="var(--house-glass-light)" /><stop offset="1" stopColor="var(--house-glass)" />
            </linearGradient>
            <linearGradient id={id + '-accent'} x1="0" y1="0" x2="1" y2="1">
              <stop stopColor="var(--accent-primary)" stopOpacity=".75" /><stop offset="1" stopColor="var(--accent-primary)" stopOpacity=".32" />
            </linearGradient>
            <radialGradient id={id + '-fade'} cx="50%" cy="47%" rx="65%" ry="64%">
              <stop offset=".46" stopColor="white" /><stop offset=".72" stopColor="white" stopOpacity=".96" /><stop offset="1" stopColor="white" stopOpacity="0" />
            </radialGradient>
            <radialGradient id={id + '-shadow'}><stop stopColor="var(--house-shadow)" stopOpacity=".18" /><stop offset="1" stopColor="var(--house-shadow)" stopOpacity="0" /></radialGradient>
            <mask id={id + '-mask'}><rect width="600" height="430" fill={paint('fade')} /></mask>
          </defs>
          <g mask={paint('mask')} strokeLinejoin="round">
            <ellipse cx="308" cy="288" rx="248" ry="59" fill={paint('shadow')} />
            <path d="M65 252 281 164 550 252 323 342Z" fill="var(--house-ground)" opacity=".7" />
            <path d="M-20 290 20 270 633 390 590 429Z" fill="var(--house-road)" />
            <path d="M-20 290 590 429M20 270 633 390" stroke="var(--house-roof)" strokeWidth="5" />
            <path d="M12 291 608 410" stroke="var(--house-highlight)" strokeWidth="2" strokeDasharray="19 19" opacity=".8" />
            <path d="M60 264 87 254 286 321 263 333Z" fill="var(--house-trim)" />
            <g transform="translate(520 224)"><Tree /></g>
            <path d="M130 173 222 105 320 235V310L130 248Z" fill={paint('wall')} />
            <path d="M320 235 490 173V252L320 310Z" fill={paint('side')} />
            <path d="M130 238 320 300 490 242V253L320 315 130 250Z" fill="var(--house-stone)" />
            <path d="M222 99 402 37 507 171 320 239Z" fill="var(--house-tile)" />
            <path d="M222 99 402 37 310 105 122 177Z" fill="var(--house-tile-light)" />
            {Array.from({ length: 16 }, (_, i) => {
              const t = (i + 1) / 17;
              return <path key={'tile-' + i} d={`M${222 + 180*t} ${99 - 62*t}L${320 + 187*t} ${239 - 68*t}`}
                stroke="var(--house-tile-dark)" strokeWidth="2" opacity=".48" />;
            })}
            {[.25, .5, .75].map(t => <path key={t}
              d={`M${222+98*t} ${99+140*t}L${402+105*t} ${37+134*t}`}
              stroke="var(--house-tile-light)" strokeWidth="1.5" opacity=".65" />)}
            <path d="M122 177 222 99 402 37M320 239 507 171" stroke="var(--house-tile-dark)" strokeWidth="5" strokeLinecap="round" fill="none" />
            <path d="M222 99 320 239" stroke="var(--house-tile-light)" strokeWidth="5" strokeLinecap="round" />
            <path d="M207 164V146Q222 132 237 156V174Z" fill="var(--accent-primary)" opacity=".65" />
            <path d="M222 144V169M208 155 237 165" stroke="var(--house-wall-light)" strokeWidth="2" />
            <path d="M149 192 191 206V240L149 226Z" fill={paint('glass')} stroke="var(--house-wall-light)" strokeWidth="3" />
            <path d="M143 190 153 193V228L143 225ZM188 205 198 208V243L188 240Z" fill="var(--accent-primary)" />
            <path d="M169 199V233M152 210 189 222" stroke="var(--house-wall-light)" strokeWidth="2" />
            <path d="M234 219Q249 213 264 229V291L234 281Z" fill="var(--house-wood)" />
            <path d="M241 228V278M248 230V281M255 234V284" stroke="var(--house-tile-dark)" strokeWidth="1" opacity=".4" />
            <circle cx="257" cy="259" r="2" fill="var(--house-wall-light)" />
            <path d="M356 233 407 214V248L356 267Z" fill={paint('glass')} stroke="var(--house-wall-light)" strokeWidth="3" />
            <path d="M351 235 363 231V265L351 269ZM400 216 412 212V246L400 250Z" fill="var(--accent-primary)" />
            <path d="M380 225V258" stroke="var(--house-wall-light)" strokeWidth="2" />
            <path d="M106 245 314 313 342 303 134 235Z" fill="var(--house-stone)" />
            <path d="M107 248 314 316 342 306" stroke="var(--house-trim)" strokeWidth="5" fill="none" />
            <path d="M116 199V248M211 230V279M307 261V311" stroke="var(--house-wall-light)" strokeWidth="7" strokeLinecap="round" />
            <path d="M115 236V249M210 267V280M306 298V312" stroke="var(--house-stone)" strokeWidth="8" />
            <path d="M110 180 133 171 331 236 310 263 98 194Z" fill="var(--house-tile-light)" />
            {Array.from({ length: 15 }, (_, i) => <path key={'porch-' + i}
              d={`M${120+i*13} ${175+i*4.3}l-14 22`} stroke="var(--house-tile-dark)" strokeWidth="1.4" opacity=".45" />)}
            <path d="M98 194 310 263 331 236" stroke="var(--house-tile-dark)" strokeWidth="4" fill="none" />
            <path d="M152 239 186 250V256L152 245ZM156 245V255M181 253V263" stroke="var(--house-wood)" strokeWidth="3" fill="var(--house-wood)" />
            <path d="M303 317 334 306 361 316 330 328Z" fill="var(--house-roof)" />
            <path d="M303 322 330 333 361 321" stroke="var(--house-trim)" strokeWidth="4" fill="none" />
            <path d="M423 264 470 247 486 255 439 273Z" fill="var(--house-foliage)" />
            {[0, 1, 2, 3].map(i => <g key={'garden-' + i} transform={`translate(${436+i*11} ${259-i*4})`}>
              <path d="M0 0V-12" stroke="var(--house-foliage)" strokeWidth="2" />
              <circle cy="-13" r="4" fill="var(--accent-primary)" opacity=".8" />
            </g>)}
            <path d="M280 287 295 292 291 307 282 304Z" fill="var(--house-tile)" />
            <ellipse cx="287" cy="287" rx="10" ry="7" fill="var(--house-foliage)" />
            <g transform="translate(70 238)"><Tree /></g>
            <g transform="translate(487 295) scale(.65)"><Tree /></g>
            <g transform="translate(364 317)"><Person waving /></g>
            <g className="architecture-walker" transform="translate(234 297)"><Person /></g>
            <g className="architecture-car-route">
              <g transform="translate(165 311)">
                <ellipse cx="44" cy="30" rx="61" ry="14" fill="var(--house-shadow)" opacity=".13" />
                <g className="architecture-car-body">
                  <path d="M-8 6 15-4 75 10 96 26 76 37 0 20Z" fill="var(--accent-primary)" />
                  <path d="M8 2 23-15 61-7 77 12 59 21Z" fill="var(--accent-primary)" />
                  <path d="M14 2 26-11 39-8 39 9Z" fill="var(--house-glass-light)" />
                  <path d="M44-7 59-4 70 10 44 10Z" fill="var(--house-glass)" />
                  <path d="M-8 6 59 22 96 26 76 37 0 20Z" fill="var(--house-frame)" opacity=".13" />
                  <path d="M59 22 76 15 96 26 76 32Z" fill="var(--house-highlight)" opacity=".2" />
                  <ellipse cx="14" cy="22" rx="8" ry="10" transform="rotate(-15 14 22)" fill="var(--house-frame)" />
                  <ellipse cx="14" cy="22" rx="4" ry="5" fill="var(--house-trim)" />
                  <ellipse cx="73" cy="35" rx="8" ry="10" transform="rotate(-15 73 35)" fill="var(--house-frame)" />
                  <ellipse cx="73" cy="35" rx="4" ry="5" fill="var(--house-trim)" />
                  <path d="M86 25 93 27M-4 10 2 12" stroke="var(--house-highlight)" strokeWidth="3" strokeLinecap="round" />
                </g>
              </g>
            </g>
          </g>
        </svg>
      </div>
      <div className="architecture-links">
        <button type="button" onClick={onWishlist}><span><strong>{wishes}</strong> desejos para realizar</span><ArrowUpRight size={16} /></button>
        <button type="button" onClick={onProducts}><span><strong>{products}</strong> produtos <span className="architecture-room-count">· {rooms} ambientes</span></span><ArrowUpRight size={16} /></button>
      </div>
    </section>
  );
}

function Tree() {
  return <g>
    <ellipse cy="10" rx="25" ry="8" fill="var(--house-shadow)" opacity=".1" />
    <path d="M0 5V-46M0-20-12-34M0-30 12-43" stroke="var(--house-frame)" strokeWidth="4" strokeLinecap="round" />
    <g className="architecture-tree-crown">
      <ellipse cy="-52" rx="24" ry="29" fill="var(--house-foliage)" />
      <ellipse cx="-12" cy="-44" rx="17" ry="23" fill="var(--house-foliage)" />
      <ellipse cx="11" cy="-51" rx="17" ry="25" fill="var(--accent-primary)" opacity=".2" />
      <ellipse cx="-7" cy="-62" rx="14" ry="17" fill="var(--house-highlight)" opacity=".15" />
    </g>
  </g>;
}

function Person({ waving = false }: { waving?: boolean }) {
  return <g>
    <ellipse cy="4" rx="10" ry="4" fill="var(--house-shadow)" opacity=".16" />
    <g className="architecture-person-body">
      <path className="architecture-leg-one" d="M-3-14-5 0" stroke="var(--house-frame)" strokeWidth="4" strokeLinecap="round" />
      <path className="architecture-leg-two" d="M3-14 6 0" stroke="var(--house-frame)" strokeWidth="4" strokeLinecap="round" />
      <path d="M-5-30Q0-33 5-30L6-14H-6Z" fill="var(--accent-primary)" />
      <path d="M-5-28-10-18" stroke="#d6ad92" strokeWidth="3" strokeLinecap="round" />
      <path className={waving ? 'architecture-wave' : undefined} d={waving ? 'M5-28 11-33 11-40' : 'M5-28 10-18'} stroke="#d6ad92" strokeWidth="3" strokeLinecap="round" fill="none" />
      <circle cy="-39" r="6" fill="#d6ad92" />
      <path d="M-6-40Q-6-48 1-46Q7-46 6-39L2-42Z" fill="var(--house-frame)" />
    </g>
  </g>;
}
