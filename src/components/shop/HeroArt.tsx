// Original illustration: a jharokha (palace window) arch framing a blouse silhouette traced in
// gold "zari" line-work. Used when the owner has not uploaded a hero photograph yet.
export function HeroArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 520 640" className={className} role="img" aria-label="Illustration of an embroidered blouse framed by a palace arch">
      <defs>
        <linearGradient id="arch-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5c242b" />
          <stop offset="1" stopColor="#3f171c" />
        </linearGradient>
        <linearGradient id="silk" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8b3b45" />
          <stop offset="0.55" stopColor="#722f37" />
          <stop offset="1" stopColor="#4f1d24" />
        </linearGradient>
        <pattern id="zari" width="18" height="18" patternUnits="userSpaceOnUse">
          <circle cx="9" cy="9" r="1.1" fill="#c5a059" opacity="0.75" />
          <circle cx="0" cy="0" r="0.7" fill="#c5a059" opacity="0.5" /><circle cx="18" cy="18" r="0.7" fill="#c5a059" opacity="0.5" />
        </pattern>
        <clipPath id="arch-clip"><path d="M40 640V250C40 120 150 40 260 20c110 20 220 100 220 230v390z" /></clipPath>
      </defs>
      {/* arch */}
      <path d="M40 640V250C40 120 150 40 260 20c110 20 220 100 220 230v390z" fill="url(#arch-bg)" />
      <g clipPath="url(#arch-clip)">
        <g opacity="0.16" stroke="#c5a059" fill="none" strokeWidth="1">
          {Array.from({ length: 9 }, (_, i) => <circle key={i} cx="260" cy="250" r={60 + i * 42} />)}
        </g>
      </g>
      <path d="M58 640V252C58 132 160 58 260 39c100 19 202 93 202 213v388" fill="none" stroke="#c5a059" strokeWidth="1.4" />
      <path d="M72 640V255C72 142 168 74 260 56c92 18 188 86 188 199v385" fill="none" stroke="#c5a059" strokeWidth="0.6" strokeDasharray="2 5" />
      {/* hanging lotus */}
      <g stroke="#c5a059" fill="none" strokeWidth="1.2">
        <path d="M260 56v52" /><path d="M248 118c4-10 8-12 12-12s8 2 12 12c-4 6-8 8-12 8s-8-2-12-8z" fill="#c5a059" fillOpacity="0.25" />
        <circle cx="260" cy="134" r="2.2" fill="#c5a059" />
      </g>
      {/* blouse silhouette: front view with sweetheart neck and elbow sleeves */}
      <g transform="translate(130 210)">
        <path d="M70 30 C 40 34, 18 48, 0 92 L 22 170 L 52 158 L 60 128 L 66 250 C 110 264, 150 264, 194 250 L 200 128 L 208 158 L 238 170 L 260 92 C 242 48, 220 34, 190 30
                 C 178 60, 160 86, 130 92 C 100 86, 82 60, 70 30 Z" fill="url(#silk)" stroke="#c5a059" strokeWidth="1.6" />
        <path d="M70 30 C 40 34, 18 48, 0 92 L 22 170 L 52 158 L 60 128 L 66 250 C 110 264, 150 264, 194 250 L 200 128 L 208 158 L 238 170 L 260 92 C 242 48, 220 34, 190 30
                 C 178 60, 160 86, 130 92 C 100 86, 82 60, 70 30 Z" fill="url(#zari)" opacity="0.55" />
        {/* neckline embroidery */}
        <path d="M74 38 C 86 66, 104 86, 130 98 C 156 86, 174 66, 186 38" fill="none" stroke="#e8c59a" strokeWidth="2.2" />
        <path d="M80 44 C 92 70, 108 88, 130 106 C 152 88, 168 70, 180 44" fill="none" stroke="#c5a059" strokeWidth="1" strokeDasharray="1 4" strokeLinecap="round" />
        {/* sleeve borders */}
        <path d="M6 106 L 26 162" stroke="#e8c59a" strokeWidth="2" /><path d="M254 106 L 234 162" stroke="#e8c59a" strokeWidth="2" />
        <path d="M14 120 L 32 158" stroke="#c5a059" strokeWidth="5" strokeDasharray="0.1 7" strokeLinecap="round" />
        <path d="M246 120 L 228 158" stroke="#c5a059" strokeWidth="5" strokeDasharray="0.1 7" strokeLinecap="round" />
        {/* waist band + buta motifs */}
        <path d="M68 236 C 110 250, 150 250, 192 236" fill="none" stroke="#e8c59a" strokeWidth="2" />
        {[[100, 160], [160, 160], [130, 200], [96, 214], [164, 214]].map(([x, y], i) => (
          <g key={i} transform={`translate(${x} ${y})`} fill="none" stroke="#e8c59a" strokeWidth="1.1">
            <path d="M0 -9 c5 0 8 4 8 8 s-3 8-8 8 c-2 0-3.5-1.5-3.5-3.4 0-1.8 1.4-3 3.2-3" />
            <circle r="1" fill="#e8c59a" />
          </g>
        ))}
      </g>
      {/* plinth */}
      <rect x="40" y="600" width="440" height="40" fill="#3f171c" />
      <path d="M40 600h440" stroke="#c5a059" strokeWidth="1.2" />
    </svg>
  )
}
