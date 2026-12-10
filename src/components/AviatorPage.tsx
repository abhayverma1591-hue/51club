import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, Copy, X } from 'lucide-react';
import {
  GAME_COIN_LOGO_URL,
  RectangularRefreshIcon,
} from './SharedIcons';
import {
  AVIATOR_CONFIG,
  type AccountSummary,
  type AviatorActiveBet,
  type AviatorChannel,
  type AviatorLiveBetEntry,
  type AviatorMyBetRecord,
  type AviatorPhase,
  type AviatorRoundHistoryItem,
  type AviatorStateResponse,
  type AviatorTopWinRecord,
} from '../shared/financeTypes';
import { api } from '../services/api';
import {
  AVIATOR_BG_MUSIC_URL,
  AVIATOR_CRASH_SFX_URL,
  AVIATOR_LOADER_LOGO_URL,
  AVIATOR_SPRIBE_S_URL,
  AVIATOR_UFC_PARTNER_URL,
  AVIATOR_WORDMARK_LOGO_URL,
  SPRIBE_POWERED_LOGO_URL,
  preloadAviatorImages,
  preloadImage,
} from '../utils/aviatorAssets';

interface AviatorPageProps {
  channel?: AviatorChannel;
  account: AccountSummary | null;
  onBack: () => void;
  onOpenDeposit: () => void;
  onOpenCustomerService?: () => void;
  onAccountUpdated: (account: AccountSummary) => void;
  onRefreshAccount: () => Promise<void>;
  showToast: (msg: string) => void;
  skipSplash?: boolean;
}

// Exact new user-provided Aviator Red Outline Plane SVG with animated 3D propeller spin (0.75s per full round)
const AviatorPlaneSvg: React.FC<{ className?: string }> = React.memo(({ className = 'w-[108px] h-[64px]' }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 704 416"
    className={className}
    style={{ display: 'block' }}
    aria-hidden="true"
  >
    <g fill="#DE283A" fillRule="evenodd">
      <path d="M116.50 397.20Q114.33 397.68 112.67 397.71Q111.00 397.73 110.08 397.47Q109.17 397.20 108.00 396.46Q106.83 395.72 104.33 393.24Q101.83 390.76 101.17 390.29Q100.50 389.82 99.33 389.47Q98.17 389.12 96.42 389.09Q94.67 389.06 93.17 388.74Q91.67 388.41 89.92 387.55Q88.17 386.68 86.81 385.59Q85.45 384.50 84.55 383.33Q83.65 382.17 83.09 380.92Q82.53 379.67 82.40 378.42Q82.26 377.17 82.47 376.33Q82.68 375.50 83.09 374.92Q83.51 374.33 84.25 373.75Q85.00 373.16 89.50 370.97Q94.00 368.78 94.22 368.56Q94.43 368.33 94.36 368.08Q94.29 367.83 91.73 365.21Q89.17 362.59 84.92 358.58Q80.67 354.58 67.58 341.75Q54.50 328.92 50.42 325.10Q46.33 321.28 45.58 320.70Q44.83 320.12 44.42 320.11Q44.00 320.10 35.58 323.81Q27.17 327.52 25.50 328.01Q23.83 328.51 22.92 328.53Q22.00 328.54 21.33 328.27Q20.67 328.00 20.00 327.37Q19.33 326.74 19.07 326.37Q18.80 326.00 18.56 325.33Q18.32 324.67 18.13 323.50Q17.94 322.33 17.93 320.67Q17.92 319.00 18.20 317.33Q18.48 315.67 19.07 314.42Q19.65 313.17 20.54 312.08Q21.42 311.00 22.88 309.82Q24.33 308.65 27.17 306.75Q30.00 304.85 30.55 304.26Q31.11 303.67 31.05 303.25Q30.99 302.83 30.16 301.92Q29.32 301.00 28.90 300.25Q28.49 299.50 28.29 298.75Q28.10 298.00 28.10 297.00Q28.09 296.00 28.28 295.17Q28.47 294.33 28.81 293.58Q29.15 292.83 29.57 292.22Q30.00 291.61 30.92 290.68Q31.83 289.76 34.50 287.87Q37.17 285.98 41.75 283.47Q46.33 280.96 51.17 278.94Q56.00 276.92 59.50 275.94Q63.00 274.95 64.83 274.77Q66.67 274.58 68.25 274.78Q69.83 274.98 71.92 275.65Q74.00 276.32 76.03 277.33Q78.07 278.33 82.62 281.32Q87.17 284.31 95.17 290.44Q103.17 296.56 107.25 299.54Q111.33 302.52 118.50 307.27Q125.67 312.02 128.83 313.86Q132.00 315.70 134.08 316.69Q136.17 317.68 138.50 318.43Q140.83 319.18 142.92 319.46Q145.00 319.74 146.50 319.54Q148.00 319.34 150.75 318.43Q153.50 317.52 157.58 315.81Q161.67 314.11 167.25 311.57Q172.83 309.04 187.33 301.96Q201.83 294.88 213.25 289.04Q224.67 283.20 229.70 280.44Q234.73 277.67 234.90 277.50Q235.06 277.33 234.61 277.39Q234.17 277.45 233.00 277.92Q231.83 278.40 218.25 284.62Q204.67 290.85 203.42 291.32Q202.17 291.80 201.67 291.78Q201.17 291.77 200.30 291.13Q199.43 290.50 198.58 289.25Q197.73 288.00 197.34 286.75Q196.96 285.50 197.05 284.58Q197.15 283.67 197.73 282.50Q198.32 281.33 199.55 280.08Q200.77 278.83 202.05 277.91Q203.33 276.98 205.92 275.50Q208.50 274.01 209.34 273.25Q210.17 272.50 210.39 271.83Q210.61 271.17 210.39 270.53Q210.17 269.88 209.44 269.28Q208.72 268.67 208.11 268.58Q207.50 268.49 206.08 268.90Q204.67 269.32 202.33 270.31Q200.00 271.30 185.50 278.42Q171.00 285.54 164.17 288.69Q157.33 291.85 156.17 292.30Q155.00 292.75 154.50 292.83Q154.00 292.90 153.17 292.68Q152.33 292.45 151.73 291.98Q151.12 291.50 150.64 290.42Q150.16 289.33 150.04 288.00Q149.92 286.67 150.10 284.92Q150.29 283.17 150.72 281.25Q151.15 279.33 151.84 277.08Q152.53 274.83 153.08 273.50Q153.63 272.17 154.48 270.83Q155.32 269.50 156.28 268.42Q157.25 267.33 159.46 265.60Q161.67 263.86 164.42 262.17Q167.17 260.48 180.95 253.07Q194.74 245.67 198.28 243.59Q201.83 241.52 203.25 240.47Q204.67 239.42 205.00 239.04Q205.34 238.67 205.61 238.08Q205.87 237.50 205.86 237.25Q205.86 237.00 205.68 236.83Q205.50 236.66 204.75 236.74Q204.00 236.82 198.00 239.26Q192.00 241.69 190.00 242.27Q188.00 242.85 187.25 242.80Q186.50 242.74 185.50 242.21Q184.50 241.69 182.96 240.43Q181.42 239.17 174.59 232.17Q167.76 225.17 165.85 223.00Q163.95 220.83 162.77 219.25Q161.59 217.67 161.06 216.58Q160.54 215.50 160.43 214.58Q160.32 213.67 160.49 213.00Q160.65 212.33 161.02 211.58Q161.39 210.83 162.53 209.29Q163.67 207.76 165.58 206.04Q167.50 204.31 170.00 202.65Q172.50 200.98 173.92 200.22Q175.33 199.46 178.25 198.22Q181.17 196.98 183.92 196.07Q186.67 195.15 188.50 194.72Q190.33 194.29 193.83 193.85Q197.33 193.42 201.50 193.42Q205.67 193.42 208.25 193.59Q210.83 193.77 218.50 194.61Q226.17 195.46 276.17 202.12Q326.17 208.79 329.92 209.37Q333.67 209.95 340.42 211.25Q347.17 212.54 352.33 213.00Q357.50 213.46 363.75 214.50Q370.00 215.54 385.33 217.71Q400.67 219.88 412.58 221.33Q424.50 222.79 426.83 223.22Q429.17 223.65 431.33 224.20Q433.50 224.75 434.92 225.27Q436.33 225.80 437.60 226.56Q438.86 227.33 439.27 228.08Q439.68 228.83 440.02 230.00Q440.35 231.17 440.62 232.83Q440.90 234.50 441.09 236.83Q441.29 239.17 441.53 239.83Q441.77 240.50 451.05 244.09Q460.33 247.68 460.75 247.73Q461.17 247.77 467.33 245.28Q473.50 242.78 482.08 238.74Q490.67 234.71 503.25 228.29Q515.83 221.87 523.58 217.66Q531.33 213.45 536.08 210.70Q540.83 207.96 543.75 206.56Q546.67 205.15 548.17 204.72Q549.67 204.29 550.50 204.31Q551.33 204.32 553.00 204.94Q554.67 205.56 557.33 206.87Q560.00 208.18 560.42 208.32Q560.83 208.46 561.03 208.40Q561.23 208.33 561.22 208.00Q561.21 207.67 560.37 205.75Q559.54 203.83 555.42 195.50Q551.30 187.17 548.18 180.33Q545.05 173.50 542.43 167.17Q539.82 160.83 537.51 154.83Q535.20 148.83 534.31 147.25Q533.42 145.67 532.71 144.88Q532.00 144.09 531.25 143.77Q530.50 143.44 529.42 143.27Q528.33 143.10 524.83 143.10Q521.33 143.09 517.00 143.52Q512.67 143.96 507.92 144.80Q503.17 145.65 500.33 146.40Q497.50 147.15 492.75 148.64Q488.00 150.14 473.92 155.39Q459.83 160.65 454.42 162.85Q449.00 165.05 441.75 168.51Q434.50 171.96 413.00 182.79Q391.50 193.63 383.50 197.84Q375.50 202.05 370.75 204.88Q366.00 207.70 364.75 208.19Q363.50 208.67 361.67 208.79Q359.83 208.91 343.83 207.74Q327.83 206.56 322.58 206.06Q317.33 205.56 316.17 205.32Q315.00 205.08 314.11 204.62Q313.21 204.17 312.32 203.42Q311.43 202.67 310.79 201.83Q310.15 201.00 309.65 199.92Q309.16 198.83 309.07 197.58Q308.99 196.33 309.23 195.17Q309.48 194.00 310.15 192.00Q310.82 190.00 312.23 187.00Q313.65 184.00 314.22 183.17Q314.78 182.33 315.85 181.17Q316.92 180.00 320.79 176.82Q324.67 173.64 329.42 170.37Q334.17 167.09 339.92 163.57Q345.67 160.05 352.92 156.13Q360.17 152.21 364.67 150.09Q369.17 147.96 372.67 146.47Q376.17 144.98 378.83 144.03Q381.50 143.09 383.67 142.52Q385.83 141.95 389.08 141.52Q392.33 141.09 394.00 141.09Q395.67 141.09 397.00 141.27Q398.33 141.45 400.92 142.13Q403.50 142.81 411.58 145.67Q419.67 148.53 421.67 149.13Q423.67 149.73 426.50 150.23Q429.33 150.73 431.92 150.73Q434.50 150.73 437.08 150.29Q439.67 149.84 464.58 143.00Q489.50 136.15 499.67 133.52Q509.83 130.90 515.83 129.59Q521.83 128.29 524.92 127.79Q528.00 127.29 530.92 127.02Q533.83 126.75 535.83 126.76Q537.83 126.77 539.92 127.04Q542.00 127.32 543.83 127.81Q545.67 128.31 547.08 128.90Q548.50 129.49 549.50 130.07Q550.50 130.65 552.08 131.95Q553.67 133.26 555.01 134.88Q556.35 136.50 557.43 138.17Q558.52 139.83 561.82 146.25Q565.13 152.67 565.80 153.75Q566.46 154.83 566.77 155.75Q567.07 156.67 568.54 159.50Q570.02 162.33 570.40 163.50Q570.78 164.67 569.96 165.58Q569.13 166.50 568.99 166.92Q568.84 167.33 568.92 167.75Q569.00 168.17 573.14 177.25Q577.28 186.33 578.20 188.67Q579.13 191.00 579.32 191.25Q579.50 191.49 579.92 191.71Q580.33 191.94 581.42 192.02Q582.50 192.10 582.71 192.30Q582.92 192.50 583.12 193.50Q583.32 194.50 583.75 195.75Q584.17 197.00 584.78 200.25Q585.39 203.50 584.97 207.25Q584.54 211.00 584.11 213.08Q583.68 215.17 583.03 217.00Q582.37 218.83 581.03 221.17Q579.69 223.50 578.30 225.17Q576.92 226.83 574.37 229.11Q571.83 231.39 569.00 233.46Q566.17 235.53 562.58 237.77Q559.00 240.02 552.33 243.69Q545.67 247.37 537.42 251.54Q529.17 255.71 514.92 262.37Q500.67 269.04 485.42 275.61Q470.17 282.18 464.75 284.35Q459.33 286.52 451.75 289.30Q444.17 292.08 421.75 299.80Q399.33 307.53 366.75 318.22Q334.17 328.91 299.83 339.66Q265.50 350.41 245.50 356.47Q225.50 362.53 208.67 367.81Q191.83 373.09 157.33 384.27Q122.83 395.46 120.75 396.10Q118.67 396.73 116.50 397.20ZM401.87 173.80Q402.40 173.83 405.12 172.34Q407.83 170.85 409.58 169.66Q411.33 168.46 413.42 167.90Q415.50 167.35 417.00 166.54Q418.50 165.73 419.25 165.14Q420.00 164.55 420.25 164.11Q420.49 163.67 420.59 163.00Q420.69 162.33 420.49 161.50Q420.28 160.67 419.64 160.07Q419.00 159.48 417.08 158.47Q415.17 157.46 413.08 156.69Q411.00 155.92 408.75 155.30Q406.50 154.68 403.50 153.16Q400.50 151.64 398.83 151.23Q397.17 150.82 395.75 150.63Q394.33 150.44 392.50 150.51Q390.67 150.58 390.17 151.09Q389.67 151.60 389.44 152.38Q389.20 153.17 389.30 153.92Q389.40 154.67 389.78 155.28Q390.17 155.90 390.58 156.15Q391.00 156.41 395.50 158.10Q400.00 159.80 401.33 160.50Q402.67 161.20 403.13 161.77Q403.60 162.33 403.74 162.92Q403.89 163.50 403.67 164.25Q403.44 165.00 402.89 165.79Q402.33 166.58 400.92 167.85Q399.50 169.13 399.34 169.73Q399.17 170.33 399.28 171.08Q399.40 171.83 399.75 172.42Q400.10 173.00 400.72 173.38Q401.33 173.77 401.87 173.80ZM483.00 225.30Q481.50 225.68 480.58 225.59Q479.67 225.50 479.11 225.00Q478.56 224.50 478.38 223.67Q478.19 222.83 478.36 221.58Q478.52 220.33 479.54 217.50Q480.55 214.67 483.21 209.17Q485.87 203.67 486.94 201.17Q488.02 198.67 488.60 196.83Q489.18 195.00 489.38 193.50Q489.57 192.00 489.38 191.00Q489.19 190.00 488.69 188.92Q488.18 187.83 485.17 183.92Q482.15 180.00 480.97 178.00Q479.79 176.00 479.36 174.67Q478.94 173.33 479.05 172.00Q479.16 170.67 479.67 169.80Q480.17 168.94 481.36 167.89Q482.54 166.83 483.61 166.41Q484.67 165.99 485.50 165.99Q486.33 165.99 487.08 166.23Q487.83 166.46 488.83 167.06Q489.83 167.65 492.72 170.49Q495.61 173.33 496.14 173.70Q496.67 174.06 496.91 174.03Q497.15 174.00 497.36 173.58Q497.56 173.17 498.86 167.92Q500.15 162.67 500.97 160.50Q501.80 158.33 502.56 157.25Q503.33 156.17 503.86 155.75Q504.38 155.33 505.11 155.00Q505.83 154.66 506.50 154.71Q507.17 154.76 507.77 155.21Q508.38 155.67 508.81 156.50Q509.24 157.33 509.56 159.00Q509.88 160.67 509.90 161.83Q509.92 163.00 509.81 164.25Q509.71 165.50 509.08 169.00Q508.46 172.50 508.04 175.67Q507.62 178.83 507.21 183.58Q506.80 188.33 506.96 188.67Q507.12 189.00 510.67 193.50Q514.23 198.00 515.34 199.67Q516.45 201.33 516.90 202.25Q517.35 203.17 517.60 204.00Q517.85 204.83 517.79 206.17Q517.74 207.50 517.40 208.17Q517.06 208.83 516.45 209.51Q515.83 210.19 514.42 211.15Q513.00 212.12 512.42 212.38Q511.83 212.63 511.33 212.69Q510.83 212.75 510.08 212.58Q509.33 212.41 508.75 212.10Q508.17 211.78 505.58 209.71Q503.00 207.65 502.58 207.49Q502.17 207.32 500.76 210.50Q499.35 213.67 498.53 214.83Q497.72 216.00 496.64 217.17Q495.56 218.33 493.95 219.59Q492.33 220.84 490.17 222.11Q488.00 223.37 486.25 224.14Q484.50 224.91 483.00 225.30ZM345.46 184.78Q348.25 184.83 349.46 184.59Q350.67 184.35 351.75 183.94Q352.83 183.54 358.17 180.79Q363.50 178.04 367.83 175.58Q372.17 173.12 374.33 172.04Q376.50 170.96 379.92 169.51Q383.33 168.07 383.94 167.53Q384.55 167.00 384.86 166.41Q385.17 165.81 385.24 165.07Q385.31 164.33 385.04 163.50Q384.78 162.67 384.47 162.31Q384.17 161.96 383.83 161.79Q383.50 161.63 378.92 161.03Q374.33 160.43 372.83 160.43Q371.33 160.43 369.92 160.61Q368.50 160.79 366.33 161.38Q364.17 161.97 360.42 163.55Q356.67 165.13 352.58 167.31Q348.50 169.48 343.92 172.40Q339.33 175.31 337.39 176.82Q335.44 178.33 334.92 179.00Q334.40 179.67 334.30 180.25Q334.19 180.83 334.30 181.50Q334.40 182.17 334.70 182.69Q335.00 183.22 335.42 183.50Q335.83 183.79 339.25 184.26Q342.67 184.73 345.46 184.78ZM468.25 226.80Q467.17 227.02 465.33 227.04Q463.50 227.06 459.25 226.47Q455.00 225.88 432.00 221.10Q409.00 216.32 405.58 215.72Q402.17 215.12 399.58 214.86Q397.00 214.60 395.72 214.13Q394.43 213.67 393.38 212.86Q392.33 212.06 391.83 211.11Q391.33 210.17 391.33 209.17Q391.33 208.17 391.76 207.25Q392.20 206.33 392.99 205.50Q393.77 204.67 394.72 203.99Q395.67 203.32 397.00 202.65Q398.33 201.98 405.50 199.25Q412.67 196.52 436.50 186.75Q460.33 176.98 462.58 176.30Q464.83 175.62 465.67 175.53Q466.50 175.45 467.33 175.59Q468.17 175.73 469.25 176.19Q470.33 176.65 471.83 177.79Q473.33 178.93 474.87 180.38Q476.41 181.83 478.48 184.33Q480.56 186.83 481.75 188.75Q482.95 190.67 483.40 191.67Q483.85 192.67 484.28 194.08Q484.72 195.50 484.90 197.00Q485.08 198.50 484.94 199.50Q484.81 200.50 484.51 201.33Q484.21 202.17 482.92 204.33Q481.63 206.50 477.41 214.58Q473.18 222.67 472.43 223.76Q471.67 224.86 471.17 225.35Q470.67 225.85 470.00 226.21Q469.33 226.58 468.25 226.80ZM412.46 246.37Q413.92 246.33 415.12 246.09Q416.33 245.85 417.75 245.31Q419.17 244.78 420.75 243.73Q422.33 242.69 423.54 241.59Q424.74 240.50 425.56 239.50Q426.37 238.50 426.54 237.83Q426.70 237.17 426.57 236.33Q426.44 235.50 425.97 234.72Q425.50 233.94 425.17 233.76Q424.83 233.57 423.58 233.28Q422.33 232.98 417.75 232.14Q413.17 231.29 387.00 227.37Q360.83 223.46 333.67 219.79Q306.50 216.12 296.58 214.95Q286.67 213.77 285.08 213.84Q283.50 213.91 282.50 213.43Q281.50 212.96 276.75 212.04Q272.00 211.12 271.17 211.11Q270.33 211.10 269.80 211.30Q269.27 211.50 268.80 211.91Q268.33 212.33 268.06 212.91Q267.80 213.50 267.75 214.08Q267.70 214.67 267.85 215.29Q268.00 215.90 268.33 216.40Q268.67 216.89 269.17 217.14Q269.67 217.38 275.83 218.58Q282.00 219.77 294.17 222.46Q306.33 225.15 312.33 226.60Q318.33 228.05 329.25 230.17Q340.17 232.28 347.92 233.92Q355.67 235.55 366.92 237.60Q378.17 239.65 393.58 242.92Q409.00 246.18 410.00 246.30Q411.00 246.41 412.46 246.37ZM107.12 369.74Q112.25 369.67 115.21 369.36Q118.17 369.04 122.17 368.18Q126.17 367.32 128.50 367.02Q130.83 366.71 133.67 366.11Q136.50 365.52 154.58 360.85Q172.67 356.18 190.33 350.97Q208.00 345.75 240.58 335.14Q273.17 324.53 288.58 318.81Q304.00 313.09 312.25 310.25Q320.50 307.41 324.25 305.90Q328.00 304.39 331.50 303.29Q335.00 302.19 342.17 299.61Q349.33 297.02 389.83 281.55Q430.33 266.08 430.68 265.87Q431.02 265.67 431.26 265.25Q431.49 264.83 431.49 263.75Q431.49 262.67 431.25 262.17Q431.00 261.67 430.67 261.33Q430.33 261.00 429.83 260.75Q429.33 260.50 428.58 260.38Q427.83 260.25 421.42 260.51Q415.00 260.77 413.33 260.96Q411.67 261.15 409.92 261.56Q408.17 261.97 386.50 271.24Q364.83 280.52 348.58 286.93Q332.33 293.35 311.00 301.55Q289.67 309.75 284.25 311.52Q278.83 313.30 274.33 314.49Q269.83 315.68 267.25 316.12Q264.67 316.56 263.83 316.56Q263.00 316.56 262.42 316.42Q261.83 316.28 260.80 315.81Q259.76 315.33 258.13 314.35Q256.50 313.36 251.83 309.96Q247.17 306.55 246.25 306.17Q245.33 305.79 244.50 305.86Q243.67 305.92 233.50 310.03Q223.33 314.15 209.92 319.83Q196.50 325.52 189.00 328.42Q181.50 331.32 175.58 333.92Q169.67 336.52 158.00 341.25Q146.33 345.98 141.25 348.25Q136.17 350.52 131.75 352.21Q127.33 353.91 122.75 355.39Q118.17 356.87 117.58 356.68Q117.00 356.49 116.49 355.66Q115.99 354.83 115.72 353.58Q115.45 352.33 115.62 351.50Q115.80 350.67 116.49 349.79Q117.17 348.92 118.33 347.95Q119.50 346.98 120.58 346.23Q121.67 345.48 124.41 343.91Q127.16 342.33 127.36 341.83Q127.57 341.33 127.57 340.58Q127.57 339.83 127.37 339.30Q127.17 338.77 126.83 338.36Q126.50 337.95 124.92 337.25Q123.33 336.54 120.08 335.94Q116.83 335.35 114.25 334.63Q111.67 333.91 107.50 332.23Q103.33 330.54 98.67 327.94Q94.00 325.35 87.08 320.83Q80.17 316.32 77.75 315.15Q75.33 313.98 73.42 313.47Q71.50 312.96 70.25 312.94Q69.00 312.93 67.92 313.19Q66.83 313.45 65.89 313.98Q64.94 314.50 64.55 314.98Q64.17 315.45 64.17 315.98Q64.17 316.50 64.63 317.42Q65.09 318.33 66.10 319.67Q67.11 321.00 70.44 324.75Q73.76 328.50 84.67 340.00Q95.57 351.50 97.81 354.00Q100.05 356.50 100.71 357.42Q101.36 358.33 101.89 359.33Q102.41 360.33 102.64 361.42Q102.88 362.50 102.75 363.08Q102.63 363.67 102.40 364.08Q102.17 364.50 101.25 365.10Q100.33 365.70 100.17 365.94Q100.00 366.17 100.08 366.92Q100.17 367.67 100.50 368.28Q100.83 368.89 101.42 369.35Q102.00 369.81 107.12 369.74Z" />
      <path d="M585.32 180.29Q584.83 180.92 583.66 180.46Q582.49 180.00 581.51 178.92Q580.53 177.83 579.16 175.50Q577.80 173.17 575.82 169.17Q573.85 165.17 573.43 164.97Q573.00 164.77 572.17 164.74Q571.33 164.72 571.07 164.53Q570.81 164.33 570.32 163.13Q569.83 161.92 568.39 159.13Q566.95 156.33 566.77 155.67Q566.59 155.00 566.40 152.92Q566.21 150.83 565.84 149.17Q565.46 147.50 565.53 147.08Q565.61 146.67 566.72 145.83Q567.83 144.99 568.75 144.56Q569.67 144.13 570.67 143.94Q571.67 143.76 576.50 143.75Q581.33 143.75 582.08 143.65Q582.83 143.55 584.00 143.21Q585.17 142.87 586.50 142.00Q587.83 141.14 590.00 141.59Q592.17 142.04 596.58 142.60Q601.00 143.15 602.17 143.43Q603.33 143.70 604.17 144.05Q605.00 144.39 605.75 144.99Q606.50 145.59 606.92 146.21Q607.34 146.83 607.61 148.00Q607.88 149.17 607.86 150.08Q607.85 151.00 607.46 152.42Q607.08 153.83 606.10 156.17Q605.12 158.50 603.90 160.83Q602.68 163.17 601.12 165.58Q599.57 168.00 599.53 168.50Q599.49 169.00 599.93 169.92Q600.37 170.83 600.36 171.08Q600.35 171.33 599.84 171.74Q599.33 172.15 596.03 173.99Q592.72 175.83 592.28 176.23Q591.83 176.62 591.49 177.14Q591.16 177.67 590.41 178.32Q589.67 178.98 589.25 179.14Q588.83 179.30 588.17 179.14Q587.50 178.98 587.25 179.02Q587.00 179.06 586.40 179.36Q585.80 179.67 585.32 180.29ZM580.26 158.53Q581.03 158.50 583.85 157.51Q586.67 156.52 589.72 155.01Q592.78 153.50 593.03 153.25Q593.28 153.00 593.36 152.58Q593.44 152.17 593.39 151.67Q593.33 151.17 593.08 150.67Q592.84 150.17 592.50 149.83Q592.17 149.50 591.75 149.31Q591.33 149.13 589.50 149.03Q587.67 148.92 583.50 149.01Q579.33 149.09 578.00 149.19Q576.67 149.29 576.17 149.48Q575.67 149.67 575.08 150.25Q574.50 150.83 574.23 151.50Q573.96 152.17 574.97 154.25Q575.98 156.33 576.43 157.00Q576.87 157.67 577.18 157.90Q577.50 158.13 578.50 158.34Q579.50 158.56 580.26 158.53Z" />
      <g transform="translate(588 168) rotate(67.6)">
        <g>
          <animateTransform
            attributeName="transform"
            type="scale"
            values="1 1;-1 1;1 1"
            keyTimes="0;0.5;1"
            calcMode="spline"
            keySplines="0.45 0 0.55 1;0.45 0 0.55 1"
            dur="1.45s"
            repeatCount="indefinite"
          />
          <g transform="rotate(-67.6) translate(-588 -168)">
            <path d="M567.50 145.33Q565.83 146.36 565.58 146.42Q565.33 146.47 565.17 146.33Q565.00 146.19 560.82 139.68Q556.65 133.17 551.65 124.75Q546.65 116.33 542.22 108.42Q537.80 100.50 536.59 98.08Q535.39 95.67 534.02 92.25Q532.65 88.83 529.48 79.58Q526.31 70.33 523.73 62.00Q521.15 53.67 519.23 46.92Q517.32 40.17 516.15 35.42Q514.98 30.67 514.54 28.00Q514.10 25.33 514.20 22.83Q514.29 20.33 514.55 19.17Q514.82 18.00 515.22 16.92Q515.63 15.83 516.69 14.25Q517.76 12.67 518.38 12.16Q519.00 11.66 519.83 11.25Q520.67 10.84 521.42 10.72Q522.17 10.61 523.08 10.87Q524.00 11.13 525.17 11.96Q526.33 12.79 526.93 13.48Q527.52 14.17 530.18 17.86Q532.83 21.55 538.26 29.61Q543.69 37.67 551.11 49.17Q558.52 60.67 560.98 64.75Q563.45 68.83 564.36 70.67Q565.28 72.50 566.68 76.08Q568.08 79.67 571.05 88.25Q574.03 96.83 577.91 109.00Q581.80 121.17 584.66 131.08Q587.51 141.00 586.76 141.71Q586.00 142.41 584.92 142.88Q583.83 143.34 582.67 143.54Q581.50 143.74 576.42 143.77Q571.33 143.79 570.25 144.04Q569.17 144.30 567.50 145.33ZM533.74 45.03Q534.48 45.00 535.26 44.50Q536.05 44.00 536.39 43.17Q536.73 42.33 535.37 39.75Q534.02 37.17 530.76 32.37Q527.50 27.57 526.75 27.38Q526.00 27.19 525.08 27.46Q524.17 27.72 523.70 28.20Q523.22 28.67 523.05 29.25Q522.87 29.83 524.01 32.08Q525.15 34.33 526.91 37.14Q528.67 39.95 530.33 42.17Q532.00 44.39 532.50 44.73Q533.00 45.06 533.74 45.03ZM646.50 309.48Q645.83 309.68 644.75 309.57Q643.67 309.47 642.58 308.91Q641.50 308.35 640.89 307.84Q640.29 307.33 638.72 305.33Q637.15 303.33 633.37 297.92Q629.58 292.50 623.88 283.89Q618.17 275.29 613.41 267.81Q608.65 260.33 606.02 255.92Q603.39 251.50 602.19 248.92Q600.98 246.33 599.37 242.00Q597.75 237.67 593.80 225.42Q589.85 213.17 587.64 208.25Q585.42 203.33 584.80 200.17Q584.17 197.00 583.72 195.67Q583.27 194.33 583.11 193.33Q582.96 192.33 583.04 192.08Q583.13 191.83 583.68 191.33Q584.24 190.83 584.42 190.50Q584.61 190.17 584.45 188.58Q584.29 187.00 584.96 185.25Q585.63 183.50 585.31 182.50Q584.99 181.50 585.11 181.00Q585.22 180.50 585.53 180.07Q585.83 179.64 586.42 179.35Q587.00 179.06 587.25 179.02Q587.50 178.98 588.17 179.14Q588.83 179.30 589.25 179.14Q589.67 178.98 591.25 177.37Q592.83 175.76 596.58 173.65Q600.33 171.54 600.67 171.64Q601.00 171.74 601.75 172.72Q602.50 173.71 605.31 178.27Q608.11 182.83 616.66 198.42Q625.20 214.00 627.96 219.42Q630.71 224.83 632.03 227.83Q633.35 230.83 634.80 234.58Q636.25 238.33 639.22 247.08Q642.19 255.83 644.11 262.00Q646.02 268.17 647.54 273.58Q649.06 279.00 650.22 283.83Q651.38 288.67 652.06 292.92Q652.74 297.17 652.74 298.00Q652.73 298.83 652.45 300.42Q652.18 302.00 651.40 304.00Q650.61 306.00 649.57 307.25Q648.52 308.50 647.84 308.89Q647.17 309.28 646.50 309.48ZM637.91 289.71Q638.64 289.67 639.16 289.42Q639.67 289.17 640.09 288.75Q640.50 288.33 640.77 287.75Q641.04 287.17 641.01 286.58Q640.99 286.00 638.83 282.73Q636.67 279.46 636.00 279.24Q635.33 279.03 634.58 279.16Q633.83 279.30 633.42 279.54Q633.00 279.79 632.70 280.14Q632.39 280.50 632.23 280.92Q632.06 281.33 632.14 281.67Q632.22 282.00 634.30 285.67Q636.38 289.33 636.77 289.54Q637.17 289.75 637.91 289.71Z" />
          </g>
        </g>
      </g>
    </g>
  </svg>
));

// High-DPI Flight Canvas Stage Geometry Constants (1.22x Plane Scaling + Tail Anchor Physics)
const STAGE_FLY_OFF_DURATION = 0.68;
const STAGE_CLIMB_DURATION = 5.6;
const STAGE_SUNBURST_WEDGES = 56;
const STAGE_SUNBURST_SPEED = 0.095;
const STAGE_PLANE_ASPECT = 416 / 704;
const STAGE_PLANE_SCALE_BOOST = 1.22;
const STAGE_ANCHOR_X_RATIO = 112 / 704;
const STAGE_ANCHOR_Y_RATIO = 388 / 416;

function lerpVal(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clampVal(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function smoothstepVal(e0: number, e1: number, x: number): number {
  const t = clampVal((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

function getStageStartPos(stageW: number, stageH: number) {
  return {
    x: stageW * 0.085,
    y: stageH * 0.87,
  };
}

function computeStageFlightPos(
  elapsed: number,
  stageW: number,
  stageH: number,
  planeW: number,
  planeH: number
) {
  const start = getStageStartPos(stageW, stageH);
  const maxTailX = Math.max(start.x + 24, stageW - planeW * (1 - STAGE_ANCHOR_X_RATIO) - 8);
  const cruiseX = Math.min(stageW * 0.7, maxTailX);
  const cruiseY = Math.max(planeH * STAGE_ANCHOR_Y_RATIO + 10, stageH * 0.26);

  const t = clampVal(elapsed / STAGE_CLIMB_DURATION, 0, 1);
  const easeX = 1 - Math.pow(1 - t, 1.9);
  const easeY = 1 - Math.pow(1 - t, 2.3);

  let x = lerpVal(start.x, cruiseX, easeX);
  let y = lerpVal(start.y, cruiseY, easeY);
  let pitch = lerpVal(-2.0, 0, t);

  const bobBlend = smoothstepVal(3.8, 5.8, elapsed);
  if (bobBlend > 0) {
    const ht = Math.max(0, elapsed - 4.4);
    y += (0.5 - 0.5 * Math.cos(ht * 1.15)) * (stageH * 0.2) * bobBlend;
    x += Math.sin(ht * 0.72) * (stageW * 0.05) * bobBlend;
    pitch = Math.sin(ht * 1.15) * 2.6 * bobBlend;
  }

  return {
    x: clampVal(x, start.x, maxTailX),
    y: clampVal(y, planeH * STAGE_ANCHOR_Y_RATIO + 8, stageH * 0.9),
    pitch,
  };
}

const AVATAR_COLORS = [
  ['#3b82f6', '#1e3a8a'],
  ['#ec4899', '#831843'],
  ['#f59e0b', '#78350f'],
  ['#10b981', '#064e3b'],
  ['#8b5cf6', '#4c1d95'],
  ['#ef4444', '#7f1d1d'],
  ['#06b6d4', '#164e63'],
  ['#6366f1', '#312e81'],
];

const PlayerAvatarSvg: React.FC<{ index: number; size?: number }> = ({ index, size = 24 }) => {
  const [c1, c2] = AVATAR_COLORS[Math.abs(index) % AVATAR_COLORS.length];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className="shrink-0 rounded-full"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`av-bg-${index}-${size}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={c1} />
          <stop offset="100%" stopColor={c2} />
        </linearGradient>
      </defs>
      <circle cx="12" cy="12" r="12" fill={`url(#av-bg-${index}-${size})`} />
      <circle cx="12" cy="9" r="3.6" fill="#ffffff" fillOpacity="0.92" />
      <path d="M5.5 20c1.2-3.4 3.6-5 6.5-5s5.3 1.6 6.5 5" fill="#ffffff" fillOpacity="0.88" />
    </svg>
  );
};

function getMultiplierPillClass(mult: number): string {
  if (mult >= 10) {
    return 'text-[#e038c4] bg-[#241326] border-[#521e54]';
  }
  if (mult >= 2) {
    return 'text-[#9d5cff] bg-[#1b152a] border-[#3c2463]';
  }
  return 'text-[#34b4ff] bg-[#1b1c1d] border-[#1f3459]';
}

function getMultiplierTextColor(mult: number): string {
  if (mult >= 10) return 'text-[#e038c4]';
  if (mult >= 2) return 'text-[#9d5cff]';
  return 'text-[#34b4ff]';
}

function formatInrPlain(n: number): string {
  return (Number.isFinite(n) ? n : 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

const AVIATOR_BG_BASE_GAIN = 0.55;
const AVIATOR_CRASH_SFX_GAIN = 2.0; // Exact 200% volume on FLEW AWAY!

interface PanelState {
  mode: 'Bet' | 'Auto';
  amount: number;
  amountStr: string;
  autoPlay: boolean;
  autoCashoutEnabled: boolean;
  autoCashoutStr: string;
  queuedForNext: boolean;
  busy: boolean;
}

const DEFAULT_PANEL: PanelState = {
  mode: 'Bet',
  amount: 10,
  amountStr: '10.00',
  autoPlay: false,
  autoCashoutEnabled: false,
  autoCashoutStr: '1.1',
  queuedForNext: false,
  busy: false,
};

export const AviatorPage: React.FC<AviatorPageProps> = ({
  channel = 'main',
  account,
  onBack,
  onOpenDeposit,
  onOpenCustomerService,
  onAccountUpdated,
  onRefreshAccount,
  showToast,
  skipSplash = false,
}) => {
  const isSpribe = channel === 'spribe';

  // Authentic intro sequence (skipped immediately when resumed from a page refresh)
  const [introStage, setIntroStage] = useState<'spribe-splash' | 'connecting' | 'loading' | 'ready'>(
    skipSplash ? 'ready' : isSpribe ? 'spribe-splash' : 'connecting'
  );
  const [loadPct, setLoadPct] = useState<number>(12);

  // Server-synced Aviator state
  const [gameState, setGameState] = useState<AviatorStateResponse | null>(null);
  const [pingMs, setPingMs] = useState<number>(142);

  // Monotonic performance.now()-anchored server clock & High-DPI canvas + GPU animation refs
  const serverClockBaseRef = useRef<number | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageSizeRef = useRef<{ w: number; h: number; planeW: number; planeH: number }>({
    w: 0,
    h: 0,
    planeW: 116,
    planeH: 116 * STAGE_PLANE_ASPECT,
  });
  const planeWrapperRef = useRef<HTMLDivElement | null>(null);
  const waitingBarFillRef = useRef<HTMLDivElement | null>(null);
  const flyingMultTextRef = useRef<HTMLSpanElement | null>(null);
  const cashoutText1Ref = useRef<HTMLSpanElement | null>(null);
  const cashoutText2Ref = useRef<HTMLSpanElement | null>(null);
  const lastMultRef = useRef<number>(1.0);
  const animClockRef = useRef<{
    roundId: string | null;
    smoothElapsed: number;
    lastPerf: number;
    crashStartPerf: number | null;
    crashRoundId: string | null;
    sunburstAngle: number;
    glowAlpha: number;
    glowPurpleMix: number;
    glowMagentaMix: number;
    tailX: number;
    tailY: number;
    escapeStartX: number;
    escapeStartY: number;
    lastMultText: string;
    lastCashout1: string;
    lastCashout2: string;
  }>({
    roundId: null,
    smoothElapsed: 0,
    lastPerf: 0,
    crashStartPerf: null,
    crashRoundId: null,
    sunburstAngle: 0,
    glowAlpha: 0,
    glowPurpleMix: 0,
    glowMagentaMix: 0,
    tailX: 0,
    tailY: 0,
    escapeStartX: 0,
    escapeStartY: 0,
    lastMultText: '',
    lastCashout1: '',
    lastCashout2: '',
  });

  // Dual Bet Panels
  const [panel1, setPanel1] = useState<PanelState>({ ...DEFAULT_PANEL });
  const [panel2, setPanel2] = useState<PanelState>({ ...DEFAULT_PANEL });
  const [showPanel2Body, setShowPanel2Body] = useState(true);

  // UI Overlays & Tabs
  const [showRoundHistorySheet, setShowRoundHistorySheet] = useState(false);
  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [ledgerTab, setLedgerTab] = useState<'all' | 'previous' | 'my' | 'top'>('all');
  const [topSubTab, setTopSubTab] = useState<'X' | 'Win' | 'Rounds'>('Win');
  const [topPeriod, setTopPeriod] = useState<'Day' | 'Month' | 'Year'>('Day');
  const [bannerAlert, setBannerAlert] = useState<{
    kind: 'error' | 'win';
    text: string;
    subtext?: string;
    showDepositCta?: boolean;
  } | null>(null);
  const [isRefreshingBal, setIsRefreshingBal] = useState(false);
  const [selectedFairRound, setSelectedFairRound] = useState<AviatorRoundHistoryItem | null>(null);

  const bannerTimerRef = useRef<number | null>(null);
  const prevPhaseRef = useRef<AviatorPhase | null>(null);
  const prevRoundIdRef = useRef<string | null>(null);
  const panel1Ref = useRef(panel1);
  const panel2Ref = useRef(panel2);
  panel1Ref.current = panel1;
  panel2Ref.current = panel2;
  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;
  const introStageRef = useRef(introStage);
  introStageRef.current = introStage;
  const bgMusicRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const bgGainNodeRef = useRef<GainNode | null>(null);
  const sfxCompressorRef = useRef<DynamicsCompressorNode | null>(null);
  const crashSfxRawRef = useRef<ArrayBuffer | null>(null);
  const crashSfxBufferRef = useRef<AudioBuffer | null>(null);
  const crashSfxTrimOffsetRef = useRef<number>(0);
  const crashSfxDecodingRef = useRef<boolean>(false);
  const activeCrashSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const crashFallbackAudioRef = useRef<HTMLAudioElement | null>(null);
  const bgFallbackTimerRef = useRef<number | null>(null);
  const lastCrashSfxRoundRef = useRef<string | null>(null);
  const autoPlacedRoundRef = useRef<{ p1: string | null; p2: string | null }>({
    p1: null,
    p2: null,
  });

  const triggerBanner = useCallback(
    (kind: 'error' | 'win', text: string, subtext?: string, showDepositCta = false) => {
      if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
      setBannerAlert({ kind, text, subtext, showDepositCta });
      bannerTimerRef.current = window.setTimeout(() => {
        setBannerAlert(null);
        bannerTimerRef.current = null;
      }, 3600);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
    };
  }, []);

  // Ensure Web Audio graph is initialized & decoded for 0ms-latency 200% crash SFX + seamless BG crossfade
  const decodeCrashBufferIntoCtx = useCallback((ctx: AudioContext) => {
    if (crashSfxBufferRef.current || crashSfxDecodingRef.current || !crashSfxRawRef.current) return;
    crashSfxDecodingRef.current = true;
    const rawCopy = crashSfxRawRef.current.slice(0);
    ctx
      .decodeAudioData(rawCopy)
      .then((decoded) => {
        crashSfxBufferRef.current = decoded;
        // Detect exact first audible sample to strip MP3 encoder priming padding (0% delay)
        try {
          const ch0 = decoded.getChannelData(0);
          const maxScan = Math.min(ch0.length, Math.floor(decoded.sampleRate * 0.12));
          let firstSample = 0;
          for (let i = 0; i < maxScan; i += 1) {
            if (Math.abs(ch0[i]) >= 0.008) {
              firstSample = Math.max(0, i - 16);
              break;
            }
          }
          crashSfxTrimOffsetRef.current = firstSample / decoded.sampleRate;
        } catch {
          crashSfxTrimOffsetRef.current = 0;
        }
      })
      .catch(() => {
        crashSfxDecodingRef.current = false;
      });
  }, []);

  const ensureAudioGraph = useCallback((): AudioContext | null => {
    if (typeof window === 'undefined') return null;
    const AudioCtxCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtxCtor) return null;

    if (!audioCtxRef.current) {
      try {
        const ctx = new AudioCtxCtor({ latencyHint: 'interactive' });
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -2.0;
        comp.knee.value = 6.0;
        comp.ratio.value = 4.0;
        comp.attack.value = 0.002;
        comp.release.value = 0.06;
        comp.connect(ctx.destination);
        audioCtxRef.current = ctx;
        sfxCompressorRef.current = comp;

        // Route BG music through GainNode so crash crossfade is sample-accurate & never pauses/restarts beat
        const bgEl = bgMusicRef.current;
        if (bgEl && !bgGainNodeRef.current) {
          try {
            const mediaSrc = ctx.createMediaElementSource(bgEl);
            const bgGain = ctx.createGain();
            bgGain.gain.value = AVIATOR_BG_BASE_GAIN;
            mediaSrc.connect(bgGain);
            bgGain.connect(ctx.destination);
            bgEl.volume = 1.0;
            bgGainNodeRef.current = bgGain;
          } catch {
            // Fallback to native HTMLAudioElement volume control if already attached
          }
        }
      } catch {
        return null;
      }
    }

    const ctx = audioCtxRef.current;
    if (ctx) {
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      decodeCrashBufferIntoCtx(ctx);
    }
    return ctx;
  }, [decodeCrashBufferIntoCtx]);

  // Zero-delay, zero-early 200% volume crash/flew-away MP3 with seamless continuous BG music crossfade
  const playCrashSfxNow = useCallback(
    (roundId: string) => {
      if (introStageRef.current !== 'ready' || !soundEnabledRef.current) return;
      if (lastCrashSfxRoundRef.current === roundId) return;
      lastCrashSfxRoundRef.current = roundId;

      const ctx = ensureAudioGraph();
      const buffer = crashSfxBufferRef.current;

      if (ctx && buffer && sfxCompressorRef.current) {
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
        try {
          if (activeCrashSourceRef.current) {
            try {
              activeCrashSourceRef.current.stop();
              activeCrashSourceRef.current.disconnect();
            } catch {
              // ignore already-stopped source
            }
            activeCrashSourceRef.current = null;
          }

          const now = ctx.currentTime;
          const trimOffset = Math.min(crashSfxTrimOffsetRef.current, Math.max(0, buffer.duration - 0.1));
          const playDur = Math.max(0.25, buffer.duration - trimOffset);

          // 200% voice/volume crash SFX routed through soft-knee limiter for crisp distortion-free punch
          const src = ctx.createBufferSource();
          src.buffer = buffer;
          const sfxGain = ctx.createGain();
          sfxGain.gain.setValueAtTime(0.01, now);
          sfxGain.gain.linearRampToValueAtTime(AVIATOR_CRASH_SFX_GAIN, now + 0.006);
          const fadeOutStart = now + Math.max(0.15, playDur - 0.06);
          sfxGain.gain.setValueAtTime(AVIATOR_CRASH_SFX_GAIN, fadeOutStart);
          sfxGain.gain.linearRampToValueAtTime(0.0001, now + playDur);

          src.connect(sfxGain);
          sfxGain.connect(sfxCompressorRef.current);
          src.start(now, trimOffset, playDur);
          activeCrashSourceRef.current = src;
          src.onended = () => {
            if (activeCrashSourceRef.current === src) {
              activeCrashSourceRef.current = null;
            }
            try {
              src.disconnect();
              sfxGain.disconnect();
            } catch {
              // ignore cleanup
            }
          };

          // Seamless BG music ducking: music NEVER stops or resets position — smoothly fades out & blends right back in
          const bgGain = bgGainNodeRef.current;
          if (bgGain) {
            const g = bgGain.gain;
            g.cancelScheduledValues(now);
            g.setValueAtTime(g.value, now);
            g.linearRampToValueAtTime(0.0001, now + 0.035);
            const blendBackStart = now + Math.max(0.45, playDur - 0.36);
            g.setValueAtTime(0.0001, blendBackStart);
            g.linearRampToValueAtTime(AVIATOR_BG_BASE_GAIN, now + playDur + 0.02);
          } else if (bgMusicRef.current) {
            const bgEl = bgMusicRef.current;
            bgEl.volume = 0;
            if (bgFallbackTimerRef.current) window.clearTimeout(bgFallbackTimerRef.current);
            bgFallbackTimerRef.current = window.setTimeout(() => {
              if (bgMusicRef.current && soundEnabledRef.current && introStageRef.current === 'ready') {
                bgMusicRef.current.volume = AVIATOR_BG_BASE_GAIN;
              }
            }, Math.round(Math.max(200, (playDur - 0.12) * 1000)));
          }
          return;
        } catch {
          // fall through to HTMLAudio fallback
        }
      }

      // Immediate fallback if Web Audio buffer is still decoding on very first load
      const fallback = crashFallbackAudioRef.current;
      if (fallback) {
        try {
          fallback.currentTime = 0;
          fallback.volume = 1.0;
          fallback.play().catch(() => {});
          if (bgMusicRef.current && !bgGainNodeRef.current) {
            bgMusicRef.current.volume = 0;
            if (bgFallbackTimerRef.current) window.clearTimeout(bgFallbackTimerRef.current);
            bgFallbackTimerRef.current = window.setTimeout(() => {
              if (bgMusicRef.current && soundEnabledRef.current && introStageRef.current === 'ready') {
                bgMusicRef.current.volume = AVIATOR_BG_BASE_GAIN;
              }
            }, 2050);
          }
        } catch {
          // ignore playback error
        }
      }
    },
    [ensureAudioGraph]
  );

  // Preload BG music + crash SFX ArrayBuffer immediately on Aviator mount (zero duplicate files)
  useEffect(() => {
    let cancelled = false;
    const audio = new Audio(AVIATOR_BG_MUSIC_URL);
    audio.loop = true;
    audio.volume = AVIATOR_BG_BASE_GAIN;
    audio.preload = 'auto';
    audio.crossOrigin = 'anonymous';
    bgMusicRef.current = audio;

    const crashFallback = new Audio(AVIATOR_CRASH_SFX_URL);
    crashFallback.preload = 'auto';
    crashFallback.volume = 1.0;
    crashFallbackAudioRef.current = crashFallback;

    // Fetch raw MP3 bytes during Connection/Loader screens so Web Audio decode completes before first flight
    fetch(AVIATOR_CRASH_SFX_URL)
      .then((resp) => (resp.ok ? resp.arrayBuffer() : null))
      .then((buf) => {
        if (cancelled || !buf) return;
        crashSfxRawRef.current = buf;
        if (audioCtxRef.current) {
          decodeCrashBufferIntoCtx(audioCtxRef.current);
        }
      })
      .catch(() => {});

    // Unlock Web Audio context early on first touch/click so crash SFX has 0ms latency
    const handleEarlyUnlock = () => {
      ensureAudioGraph();
    };
    window.addEventListener('pointerdown', handleEarlyUnlock, { passive: true });
    window.addEventListener('touchstart', handleEarlyUnlock, { passive: true });
    window.addEventListener('keydown', handleEarlyUnlock, { passive: true });

    return () => {
      cancelled = true;
      window.removeEventListener('pointerdown', handleEarlyUnlock);
      window.removeEventListener('touchstart', handleEarlyUnlock);
      window.removeEventListener('keydown', handleEarlyUnlock);
      if (bgFallbackTimerRef.current) {
        window.clearTimeout(bgFallbackTimerRef.current);
        bgFallbackTimerRef.current = null;
      }
      if (activeCrashSourceRef.current) {
        try {
          activeCrashSourceRef.current.stop();
          activeCrashSourceRef.current.disconnect();
        } catch {
          // ignore
        }
        activeCrashSourceRef.current = null;
      }
      try {
        audio.pause();
        audio.currentTime = 0;
        audio.src = '';
      } catch {
        // ignore audio cleanup error
      }
      try {
        crashFallback.pause();
        crashFallback.currentTime = 0;
        crashFallback.src = '';
      } catch {
        // ignore audio cleanup error
      }
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
      bgGainNodeRef.current = null;
      sfxCompressorRef.current = null;
      crashSfxBufferRef.current = null;
      crashSfxRawRef.current = null;
      crashSfxDecodingRef.current = false;
      bgMusicRef.current = null;
      crashFallbackAudioRef.current = null;
    };
  }, [decodeCrashBufferIntoCtx, ensureAudioGraph]);

  // Background music: starts strictly AFTER Connection & Loader pages finish ('ready')
  useEffect(() => {
    const audio = bgMusicRef.current;
    if (!audio) return;

    let unlockCleanup: (() => void) | null = null;

    if (introStage === 'ready' && soundEnabled) {
      ensureAudioGraph();
      if (bgGainNodeRef.current && audioCtxRef.current) {
        const now = audioCtxRef.current.currentTime;
        bgGainNodeRef.current.gain.cancelScheduledValues(now);
        bgGainNodeRef.current.gain.setValueAtTime(AVIATOR_BG_BASE_GAIN, now);
      } else {
        audio.volume = AVIATOR_BG_BASE_GAIN;
      }
      const attemptPlay = () => {
        const playPromise = audio.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {
            if (unlockCleanup) return;
            const handleUnlock = () => {
              ensureAudioGraph();
              if (bgMusicRef.current && soundEnabledRef.current && introStageRef.current === 'ready') {
                bgMusicRef.current.play().catch(() => {});
              }
              if (unlockCleanup) {
                unlockCleanup();
                unlockCleanup = null;
              }
            };
            window.addEventListener('pointerdown', handleUnlock, { once: true });
            window.addEventListener('keydown', handleUnlock, { once: true });
            unlockCleanup = () => {
              window.removeEventListener('pointerdown', handleUnlock);
              window.removeEventListener('keydown', handleUnlock);
            };
          });
        }
      };
      attemptPlay();
    } else {
      audio.pause();
      if (activeCrashSourceRef.current) {
        try {
          activeCrashSourceRef.current.stop();
          activeCrashSourceRef.current.disconnect();
        } catch {
          // ignore
        }
        activeCrashSourceRef.current = null;
      }
      if (crashFallbackAudioRef.current) {
        try {
          crashFallbackAudioRef.current.pause();
          crashFallbackAudioRef.current.currentTime = 0;
        } catch {
          // ignore
        }
      }
    }

    return () => {
      if (unlockCleanup) {
        unlockCleanup();
        unlockCleanup = null;
      }
    };
  }, [introStage, soundEnabled, ensureAudioGraph]);

  // Fetch live Aviator state from server with real ping measurement
  const fetchAviatorState = useCallback(
    async (lite = false) => {
      const t0 = performance.now();
      try {
        const res = await api.getAviatorState(lite, channel);
        if (
          !res ||
          typeof res !== 'object' ||
          typeof res.roundId !== 'string' ||
          typeof res.phase !== 'string' ||
          typeof res.serverNowMs !== 'number'
        ) {
          return null;
        }
        const t1 = performance.now();
        const rtt = Math.max(12, Math.round(t1 - t0));
        setPingMs((prev) => (Math.abs(prev - rtt) >= 4 ? rtt : prev));
        const sampleBase = res.serverNowMs + rtt * 0.5 - t1;
        if (serverClockBaseRef.current === null) {
          serverClockBaseRef.current = sampleBase;
        } else if (rtt < 450 || Math.abs(sampleBase - serverClockBaseRef.current) > 1500) {
          // Smooth EMA absorbs mobile RTT jitter so plane never snaps backwards/forwards
          serverClockBaseRef.current = serverClockBaseRef.current * 0.92 + sampleBase * 0.08;
        }

        // Synchronously fire 0ms-delay, 0ms-early 200% crash SFX on the exact frame FLEW AWAY! triggers
        const prevGs = gameStateRef.current;
        if (res.phase === 'crashed' && prevGs !== null && prevGs.phase !== 'crashed') {
          playCrashSfxNow(res.roundId);
        }

        const incomingHistory = Array.isArray(res.history) ? res.history.slice(0, 40) : [];
        const incomingAllBets = Array.isArray(res.allBets) ? res.allBets : [];
        const incomingTopWins = Array.isArray(res.topWins) ? res.topWins : [];
        const incomingMyBets = Array.isArray(res.myBets) ? res.myBets : [];
        const incomingActiveBets =
          res.activeBets && typeof res.activeBets === 'object'
            ? {
                panel1: res.activeBets.panel1 ?? null,
                panel2: res.activeBets.panel2 ?? null,
              }
            : { panel1: null, panel2: null };
        const incomingPreviousRound =
          res.previousRound && typeof res.previousRound === 'object'
            ? {
                roundId: String(res.previousRound.roundId || ''),
                crashPoint: Number(res.previousRound.crashPoint || 1),
                bets: Array.isArray(res.previousRound.bets) ? res.previousRound.bets : [],
                totalWinAmount: Number(res.previousRound.totalWinAmount || 0),
              }
            : null;

        setGameState((prev) => {
          const prevHistory = prev && Array.isArray(prev.history) ? prev.history.slice(0, 40) : [];
          const prevMyBets = prev && Array.isArray(prev.myBets) ? prev.myBets : [];
          const nextHistory = incomingHistory.length > 0 ? incomingHistory : prevHistory;
          return {
            ...res,
            channel,
            activeBets: incomingActiveBets,
            history: nextHistory,
            allBets: incomingAllBets,
            allBetsTotalCount:
              typeof res.allBetsTotalCount === 'number'
                ? res.allBetsTotalCount
                : res.allBetsCount ?? incomingAllBets.length,
            totalWinAmount: typeof res.totalWinAmount === 'number' ? res.totalWinAmount : 0,
            previousRound: incomingPreviousRound ?? prev?.previousRound ?? null,
            topWins: incomingTopWins,
            myBets: lite && prev ? prevMyBets : incomingMyBets,
          };
        });

        if (res.account) {
          onAccountUpdated(res.account);
        }
        return res;
      } catch {
        return null;
      }
    },
    [channel, onAccountUpdated, playCrashSfxNow]
  );

  // Authentic channel-specific intro loader sequence (always awaits splash image decode first)
  useEffect(() => {
    let active = true;
    fetchAviatorState(false);

    if (skipSplash) {
      preloadAviatorImages(isSpribe ? 'spribe' : 'main', 3500);
      setIntroStage('ready');
      return () => {
        active = false;
      };
    }

    if (isSpribe) {
      let tSplash = 0;
      let tReady = 0;
      const allAssetsPromise = preloadAviatorImages('spribe', 3500);

      // Ensure POWERED BY SPRIBE PNG is decoded before starting the visible splash hold duration
      preloadImage(SPRIBE_POWERED_LOGO_URL, 2600).then(() => {
        if (!active) return;
        tSplash = window.setTimeout(() => {
          if (!active) return;
          setIntroStage('connecting');
          const connectMinWait = new Promise<void>((resolve) => {
            tReady = window.setTimeout(resolve, 1100);
          });
          Promise.allSettled([connectMinWait, allAssetsPromise]).then(() => {
            if (active) setIntroStage('ready');
          });
        }, 1550);
      });

      return () => {
        active = false;
        if (tSplash) window.clearTimeout(tSplash);
        if (tReady) window.clearTimeout(tReady);
      };
    }

    let stepTimer = 0;
    let tFinish = 0;
    const mainAssetsPromise = preloadAviatorImages('main', 3500);
    const tConnect = window.setTimeout(() => {
      if (!active) return;
      setIntroStage('loading');
      let pct = 18;
      setLoadPct(pct);
      stepTimer = window.setInterval(() => {
        if (!active) return;
        pct = Math.min(100, pct + (pct < 85 ? 19 : 7));
        setLoadPct(pct);
        if (pct >= 100) {
          window.clearInterval(stepTimer);
          const finishMinWait = new Promise<void>((resolve) => {
            tFinish = window.setTimeout(resolve, 260);
          });
          Promise.allSettled([finishMinWait, mainAssetsPromise]).then(() => {
            if (active) setIntroStage('ready');
          });
        }
      }, 150);
    }, 520);

    return () => {
      active = false;
      window.clearTimeout(tConnect);
      if (stepTimer) window.clearInterval(stepTimer);
      if (tFinish) window.clearTimeout(tFinish);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSpribe]);

  // Continuous server polling (500ms lite sync + full MyBets sync every 3s)
  useEffect(() => {
    let count = 0;
    const poll = window.setInterval(() => {
      count += 1;
      const shouldFull = count % 6 === 0;
      fetchAviatorState(!shouldFull);
    }, 500);
    return () => window.clearInterval(poll);
  }, [fetchAviatorState]);

  // Execute real server bet for panel 1 or 2
  const executeServerBet = useCallback(
    async (panelNum: 1 | 2) => {
      const p = panelNum === 1 ? panel1Ref.current : panel2Ref.current;
      const setPanel = panelNum === 1 ? setPanel1 : setPanel2;
      if (p.busy) return;

      const parsedAmt = Math.round(p.amount * 100) / 100;
      if (!Number.isFinite(parsedAmt) || parsedAmt < AVIATOR_CONFIG.MIN_BET) {
        triggerBanner('error', `Minimum bet is ${AVIATOR_CONFIG.MIN_BET.toFixed(2)} INR`);
        return;
      }

      const currentBal = account?.balance ?? 0;
      if (currentBal < parsedAmt) {
        triggerBanner(
          'error',
          isSpribe
            ? 'Not enough balance'
            : 'Your balance is insufficient, please recharge in time.(Error:33)',
          isSpribe ? 'Please deposit to continue playing' : undefined,
          true
        );
        setPanel((prev) => ({ ...prev, autoPlay: false, queuedForNext: false }));
        return;
      }

      let autoCo: number | null = null;
      if (p.mode === 'Auto' && p.autoCashoutEnabled) {
        const val = Number(p.autoCashoutStr);
        if (Number.isFinite(val) && val >= AVIATOR_CONFIG.MIN_AUTO_CASHOUT) {
          autoCo = Math.min(AVIATOR_CONFIG.MAX_AUTO_CASHOUT, Math.round(val * 100) / 100);
        }
      }

      setPanel((prev) => ({ ...prev, busy: true, queuedForNext: false }));
      try {
        const res = await api.placeAviatorBet({
          channel,
          panel: panelNum,
          amount: parsedAmt,
          autoCashout: autoCo,
        });
        onAccountUpdated(res.account);
        setGameState((prev) =>
          prev
            ? {
                ...prev,
                activeBets: {
                  ...prev.activeBets,
                  [panelNum === 1 ? 'panel1' : 'panel2']: res.bet,
                },
              }
            : prev
        );
        fetchAviatorState(false);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to place bet';
        const isInsufficient =
          msg.toLowerCase().includes('insufficient') || msg.toLowerCase().includes('balance');
        triggerBanner(
          'error',
          isInsufficient && isSpribe ? 'Not enough balance' : msg,
          isInsufficient && isSpribe ? 'Please deposit to continue playing' : undefined,
          isInsufficient
        );
        // Stop auto-play if insufficient balance
        if (isInsufficient) {
          setPanel((prev) => ({ ...prev, autoPlay: false }));
        }
      } finally {
        setPanel((prev) => ({ ...prev, busy: false }));
      }
    },
    [account?.balance, channel, fetchAviatorState, isSpribe, onAccountUpdated, triggerBanner]
  );

  // Detect phase transitions for MyBets refresh and queued/auto-play bet placement
  useEffect(() => {
    if (!gameState) return;
    const prevPhase = prevPhaseRef.current;
    const prevRound = prevRoundIdRef.current;

    if (prevPhase !== gameState.phase) {
      if (gameState.phase === 'crashed' || gameState.phase === 'waiting') {
        fetchAviatorState(false);
      }
      prevPhaseRef.current = gameState.phase;
    }

    if (prevRound !== gameState.roundId) {
      prevRoundIdRef.current = gameState.roundId;
    }

    // Fire queued bets or Auto Play bets cleanly once waiting phase begins for a round
    if (gameState.phase === 'waiting') {
      const p1 = panel1Ref.current;
      const p2 = panel2Ref.current;
      if (
        (p1.queuedForNext || p1.autoPlay) &&
        !gameState.activeBets.panel1 &&
        !p1.busy &&
        autoPlacedRoundRef.current.p1 !== gameState.roundId
      ) {
        autoPlacedRoundRef.current.p1 = gameState.roundId;
        executeServerBet(1);
      }
      if (
        (p2.queuedForNext || p2.autoPlay) &&
        !gameState.activeBets.panel2 &&
        !p2.busy &&
        autoPlacedRoundRef.current.p2 !== gameState.roundId
      ) {
        autoPlacedRoundRef.current.p2 = gameState.roundId;
        executeServerBet(2);
      }
    }
  }, [gameState, executeServerBet, fetchAviatorState]);

  // High-DPI canvas resize & 1.22x plane sizing synchronized via ResizeObserver
  const syncCanvasSize = useCallback(() => {
    const stageEl = stageRef.current;
    const canvasEl = canvasRef.current;
    if (!stageEl || !canvasEl) return false;
    const rect = stageEl.getBoundingClientRect();
    const w = Math.floor(rect.width);
    const h = Math.floor(rect.height);
    if (w <= 0 || h <= 0) return false;

    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const targetW = Math.round(w * dpr);
    const targetH = Math.round(h * dpr);
    if (canvasEl.width !== targetW || canvasEl.height !== targetH) {
      canvasEl.width = targetW;
      canvasEl.height = targetH;
    }
    const ctx = canvasEl.getContext('2d');
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    const planeW = clampVal(w * 0.215 * STAGE_PLANE_SCALE_BOOST, 98, 154);
    const planeH = planeW * STAGE_PLANE_ASPECT;
    stageSizeRef.current = { w, h, planeW, planeH };

    const planeEl = planeWrapperRef.current;
    if (planeEl) {
      planeEl.style.width = `${planeW.toFixed(1)}px`;
      planeEl.style.height = `${planeH.toFixed(1)}px`;
    }
    return true;
  }, []);

  useEffect(() => {
    if (introStage !== 'ready') return;
    const el = stageRef.current;
    if (!el) return;
    syncCanvasSize();
    const rafOnce = window.requestAnimationFrame(() => syncCanvasSize());
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => syncCanvasSize());
      ro.observe(el);
      return () => {
        window.cancelAnimationFrame(rafOnce);
        ro.disconnect();
      };
    }
    const onResize = () => syncCanvasSize();
    window.addEventListener('resize', onResize);
    return () => {
      window.cancelAnimationFrame(rafOnce);
      window.removeEventListener('resize', onResize);
    };
  }, [introStage, syncCanvasSize]);

  // High-DPI Canvas + GPU-composited 60/120fps Flight Renderer driven by monotonic server timestamps
  useEffect(() => {
    let rafId = 0;

    const positionPlane = (anchorX: number, anchorY: number, pitchDeg: number, opacity: number) => {
      const planeEl = planeWrapperRef.current;
      if (!planeEl || !Number.isFinite(anchorX) || !Number.isFinite(anchorY)) return;
      const { planeW, planeH } = stageSizeRef.current;
      const left = anchorX - planeW * STAGE_ANCHOR_X_RATIO;
      const top = anchorY - planeH * STAGE_ANCHOR_Y_RATIO;
      planeEl.style.transform = `translate3d(${left.toFixed(2)}px, ${top.toFixed(2)}px, 0) rotate(${pitchDeg.toFixed(2)}deg)`;
      planeEl.style.opacity = String(clampVal(opacity, 0, 1));
    };

    const renderCanvas = (phaseNow: AviatorPhase | null) => {
      const canvasEl = canvasRef.current;
      const { w: stageW, h: stageH } = stageSizeRef.current;
      if (!canvasEl || stageW <= 0 || stageH <= 0) return;
      const ctx = canvasEl.getContext('2d');
      if (!ctx) return;

      const anim = animClockRef.current;

      ctx.fillStyle = '#101114';
      ctx.fillRect(0, 0, stageW, stageH);

      // Rotating bottom-left sunburst rays (56 crisp wedges)
      const maxR = Math.hypot(stageW, stageH) * 1.18;
      const wedgeAngle = (Math.PI * 2) / STAGE_SUNBURST_WEDGES;
      ctx.save();
      ctx.translate(0, stageH);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.036)';
      for (let i = 0; i < STAGE_SUNBURST_WEDGES; i += 2) {
        const a0 = anim.sunburstAngle + i * wedgeAngle;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, maxR, a0, a0 + wedgeAngle);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Ambient radial glow (Cyan-Blue < 2.00x -> Purple >= 2.00x -> Magenta >= 10.00x)
      if (anim.glowAlpha > 0.005) {
        const rBase = lerpVal(52, 145, anim.glowPurpleMix);
        const gBase = lerpVal(180, 62, anim.glowPurpleMix);
        const bBase = lerpVal(255, 248, anim.glowPurpleMix);
        const r = Math.round(lerpVal(rBase, 192, anim.glowMagentaMix));
        const g = Math.round(lerpVal(gBase, 23, anim.glowMagentaMix));
        const b = Math.round(lerpVal(bBase, 180, anim.glowMagentaMix));
        const peakA = lerpVal(0.42, 0.46, anim.glowPurpleMix) * anim.glowAlpha;

        const cx = stageW * 0.5;
        const cy = stageH * 0.5;
        const radius = Math.max(stageW, stageH) * 0.48;
        if (radius > 0) {
          const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
          grad.addColorStop(0.0, `rgba(${r},${g},${b},${peakA.toFixed(3)})`);
          grad.addColorStop(0.45, `rgba(${r},${g},${b},${(peakA * 0.45).toFixed(3)})`);
          grad.addColorStop(1.0, `rgba(${r},${g},${b},0)`);
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, stageW, stageH);
        }
      }

      // Crimson quadratic flight curve + vertical-drop gradient shading
      if (
        phaseNow === 'flying' &&
        Number.isFinite(anim.tailX) &&
        Number.isFinite(anim.tailY) &&
        anim.tailX > 2
      ) {
        const endX = clampVal(anim.tailX, 0, stageW);
        const endY = clampVal(anim.tailY, 0, stageH);
        const cpX = endX * 0.54;
        const cpY = stageH - (stageH - endY) * 0.08;

        const areaGrad = ctx.createLinearGradient(0, endY, 0, stageH);
        areaGrad.addColorStop(0.0, 'rgba(229, 25, 55, 0.56)');
        areaGrad.addColorStop(1.0, 'rgba(180, 14, 34, 0.12)');

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(0, stageH);
        ctx.quadraticCurveTo(cpX, cpY, endX, endY);
        ctx.lineTo(endX, stageH);
        ctx.closePath();
        ctx.fillStyle = areaGrad;
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(0, stageH);
        ctx.quadraticCurveTo(cpX, cpY, endX, endY);
        ctx.strokeStyle = '#E51937';
        ctx.lineWidth = 3.8;
        ctx.lineCap = 'round';
        ctx.shadowColor = 'rgba(229, 25, 55, 0.55)';
        ctx.shadowBlur = 10;
        ctx.stroke();
        ctx.restore();
      }
    };

    const tick = (nowPerf: number) => {
      const gs = gameStateRef.current;
      const anim = animClockRef.current;
      const dt = anim.lastPerf > 0 ? Math.min(0.05, Math.max(0, (nowPerf - anim.lastPerf) / 1000)) : 0.016;
      anim.lastPerf = nowPerf;

      if (stageSizeRef.current.w <= 0 || stageSizeRef.current.h <= 0) {
        syncCanvasSize();
      }

      const { w: stageW, h: stageH, planeW, planeH } = stageSizeRef.current;
      anim.sunburstAngle = (anim.sunburstAngle + STAGE_SUNBURST_SPEED * dt) % (Math.PI * 2);

      if (gs && stageW > 0 && stageH > 0) {
        const syncedNow =
          serverClockBaseRef.current !== null ? serverClockBaseRef.current + nowPerf : Date.now();

        if (gs.phase === 'waiting') {
          const total = Math.max(100, gs.waitingEndMs - gs.waitingStartMs);
          const remaining = Math.max(0, gs.waitingEndMs - syncedNow);
          const ratio = clampVal(remaining / total, 0, 1);

          if (waitingBarFillRef.current) {
            waitingBarFillRef.current.style.transform = `scaleX(${ratio.toFixed(4)})`;
          }

          anim.glowAlpha = Math.max(0, anim.glowAlpha - dt * 4.0);
          anim.glowPurpleMix = 0;
          anim.glowMagentaMix = 0;

          const start = getStageStartPos(stageW, stageH);
          anim.tailX = start.x;
          anim.tailY = start.y;
          positionPlane(start.x, start.y, 0, 1);

          lastMultRef.current = 1.0;
          anim.smoothElapsed = 0;
          anim.crashStartPerf = null;
          anim.lastMultText = '';
          anim.lastCashout1 = '';
          anim.lastCashout2 = '';
        } else if (gs.phase === 'flying') {
          const targetElapsed = Math.max(0, (syncedNow - gs.flightStartMs) / 1000);
          if (anim.roundId !== gs.roundId) {
            anim.roundId = gs.roundId;
            anim.smoothElapsed = targetElapsed;
            anim.crashStartPerf = null;
            anim.lastMultText = '';
            anim.lastCashout1 = '';
            anim.lastCashout2 = '';
          } else {
            const nextStep = anim.smoothElapsed + dt;
            const drift = targetElapsed - nextStep;
            if (Math.abs(drift) > 0.6) {
              anim.smoothElapsed = Math.max(anim.smoothElapsed, targetElapsed);
            } else {
              // Strictly monotonic slew so flight path is butter-smooth and never snaps backward
              anim.smoothElapsed = Math.max(anim.smoothElapsed, nextStep + drift * 0.1);
            }
          }

          const t = anim.smoothElapsed;
          const mult = Math.max(1.0, Math.floor(Math.exp(AVIATOR_CONFIG.GROWTH_RATE * t) * 100) / 100);
          lastMultRef.current = mult;

          anim.glowAlpha = Math.min(1, anim.glowAlpha + dt * 3.0);
          anim.glowPurpleMix = lerpVal(anim.glowPurpleMix, mult >= 2.0 ? 1 : 0, Math.min(1, dt * 3.5));
          anim.glowMagentaMix = lerpVal(anim.glowMagentaMix, mult >= 10.0 ? 1 : 0, Math.min(1, dt * 3.5));

          const pos = computeStageFlightPos(t, stageW, stageH, planeW, planeH);
          anim.tailX = pos.x;
          anim.tailY = pos.y;
          positionPlane(pos.x, pos.y, pos.pitch, 1);

          const multStr = `${mult.toFixed(2)}x`;
          if (flyingMultTextRef.current && anim.lastMultText !== multStr) {
            flyingMultTextRef.current.textContent = multStr;
            anim.lastMultText = multStr;
          }

          const b1 = gs.activeBets.panel1;
          if (b1 && b1.status === 'Active' && cashoutText1Ref.current) {
            const txt1 = `${(b1.amount * mult).toFixed(2)} INR`;
            if (anim.lastCashout1 !== txt1) {
              cashoutText1Ref.current.textContent = txt1;
              anim.lastCashout1 = txt1;
            }
          }
          const b2 = gs.activeBets.panel2;
          if (b2 && b2.status === 'Active' && cashoutText2Ref.current) {
            const txt2 = `${(b2.amount * mult).toFixed(2)} INR`;
            if (anim.lastCashout2 !== txt2) {
              cashoutText2Ref.current.textContent = txt2;
              anim.lastCashout2 = txt2;
            }
          }
        } else if (gs.phase === 'crashed') {
          if (gs.crashPoint !== null) {
            lastMultRef.current = gs.crashPoint;
          }
          anim.glowAlpha = Math.max(0, anim.glowAlpha - dt * 3.4);
          anim.lastMultText = '';
          anim.lastCashout1 = '';
          anim.lastCashout2 = '';

          if (anim.crashRoundId !== gs.roundId) {
            anim.crashRoundId = gs.roundId;
            const elapsedSinceCrash = Math.max(0, syncedNow - gs.crashedAtMs);
            anim.crashStartPerf = elapsedSinceCrash > 900 ? nowPerf - elapsedSinceCrash : nowPerf;
            const fallbackStart = getStageStartPos(stageW, stageH);
            anim.escapeStartX = Number.isFinite(anim.tailX) && anim.tailX > 0 ? anim.tailX : fallbackStart.x;
            anim.escapeStartY = Number.isFinite(anim.tailY) && anim.tailY > 0 ? anim.tailY : fallbackStart.y;
          }

          const sinceCrashSec = Math.max(0, (nowPerf - (anim.crashStartPerf ?? nowPerf)) / 1000);
          const tFly = clampVal(sinceCrashSec / STAGE_FLY_OFF_DURATION, 0, 1);
          const accel = tFly * tFly;
          const escX = anim.escapeStartX + stageW * 0.92 * accel;
          const escY = anim.escapeStartY - stageH * 0.65 * accel;
          const escOp = tFly < 0.55 ? 1 : clampVal(1 - (tFly - 0.55) / 0.45, 0, 1);
          positionPlane(escX, escY, -9 * tFly, escOp);
        }

        renderCanvas(gs.phase);
      } else if (stageW > 0 && stageH > 0) {
        renderCanvas(null);
      }

      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [syncCanvasSize]);

  // Panel button handlers
  const handlePanelPrimaryAction = async (panelNum: 1 | 2) => {
    const p = panelNum === 1 ? panel1 : panel2;
    const setPanel = panelNum === 1 ? setPanel1 : setPanel2;
    const activeBet: AviatorActiveBet | null =
      panelNum === 1 ? (gameState?.activeBets.panel1 ?? null) : (gameState?.activeBets.panel2 ?? null);
    const phase = gameState?.phase ?? 'waiting';

    if (p.busy) return;

    // 1. If active bet is flying -> CASH OUT!
    if (activeBet && activeBet.status === 'Active' && phase === 'flying') {
      setPanel((prev) => ({ ...prev, busy: true }));
      try {
        const res = await api.cashoutAviatorBet(panelNum, channel);
        onAccountUpdated(res.account);
        triggerBanner(
          'win',
          `You have cashed out! ${res.multiplier.toFixed(2)}x`,
          `Win ₹${formatInrPlain(res.payoutAmount)} INR`
        );
        setGameState((prev) =>
          prev
            ? {
                ...prev,
                activeBets: {
                  ...prev.activeBets,
                  [panelNum === 1 ? 'panel1' : 'panel2']: res.bet,
                },
              }
            : prev
        );
        fetchAviatorState(false);
      } catch (err) {
        triggerBanner('error', err instanceof Error ? err.message : 'Unable to cash out');
      } finally {
        setPanel((prev) => ({ ...prev, busy: false }));
      }
      return;
    }

    // 2. If active bet is waiting -> CANCEL & REFUND!
    if (activeBet && activeBet.status === 'Active' && phase === 'waiting') {
      setPanel((prev) => ({ ...prev, busy: true }));
      try {
        const res = await api.cancelAviatorBet(panelNum, channel);
        onAccountUpdated(res.account);
        setGameState((prev) =>
          prev
            ? {
                ...prev,
                activeBets: {
                  ...prev.activeBets,
                  [panelNum === 1 ? 'panel1' : 'panel2']: null,
                },
              }
            : prev
        );
        fetchAviatorState(false);
      } catch (err) {
        triggerBanner('error', err instanceof Error ? err.message : 'Unable to cancel bet');
      } finally {
        setPanel((prev) => ({ ...prev, busy: false }));
      }
      return;
    }

    // 3. If locally queued for next round -> CANCEL QUEUE
    if (p.queuedForNext) {
      setPanel((prev) => ({ ...prev, queuedForNext: false }));
      return;
    }

    // 4. Validate balance client-side before placing/queueing
    const currentBal = account?.balance ?? 0;
    if (currentBal < p.amount) {
      triggerBanner(
        'error',
        isSpribe
          ? 'Not enough balance'
          : 'Your balance is insufficient, please recharge in time.(Error:33)',
        isSpribe ? 'Please deposit to continue playing' : undefined,
        true
      );
      return;
    }

    // 5. If waiting -> place immediately; if flying/crashed -> queue for next round
    if (phase === 'waiting') {
      await executeServerBet(panelNum);
    } else {
      setPanel((prev) => ({ ...prev, queuedForNext: true }));
    }
  };

  const adjustPanelAmount = (panelNum: 1 | 2, nextVal: number) => {
    const clamped = Math.max(AVIATOR_CONFIG.MIN_BET, Math.min(AVIATOR_CONFIG.MAX_BET, Math.round(nextVal * 100) / 100));
    const setter = panelNum === 1 ? setPanel1 : setPanel2;
    setter((prev) => ({
      ...prev,
      amount: clamped,
      amountStr: clamped.toFixed(2),
    }));
  };

  const handleCopyText = async (text: string, label = 'Copied') => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore
    }
    showToast(label);
  };

  const handleRefreshBalClick = async () => {
    if (isRefreshingBal) return;
    setIsRefreshingBal(true);
    try {
      await onRefreshAccount();
    } finally {
      setIsRefreshingBal(false);
    }
  };



  const filteredTopWins = useMemo(() => {
    const all: AviatorTopWinRecord[] = gameState?.topWins ?? [];
    const byTime = all.filter((w) => w.timeframe === topPeriod);
    const list = byTime.length > 0 ? byTime : all;
    if (topSubTab === 'Win') return [...list].sort((a, b) => b.winAmount - a.winAmount);
    if (topSubTab === 'Rounds')
      return [...list].sort((a, b) => b.roundMaxMultiplier - a.roundMaxMultiplier);
    return [...list].sort((a, b) => b.resultMultiplier - a.resultMultiplier);
  }, [gameState?.topWins, topPeriod, topSubTab]);

  const balanceValue = account?.balance ?? 0;
  const phase: AviatorPhase = gameState?.phase ?? 'waiting';
  const historyList = gameState?.history ?? [];

  // Render single Bet Panel (Panel 1 or Panel 2)
  const renderBetPanel = (panelNum: 1 | 2) => {
    const p = panelNum === 1 ? panel1 : panel2;
    const setPanel = panelNum === 1 ? setPanel1 : setPanel2;
    const activeBet: AviatorActiveBet | null =
      panelNum === 1 ? (gameState?.activeBets.panel1 ?? null) : (gameState?.activeBets.panel2 ?? null);

    const hasActiveWaiting = Boolean(activeBet && activeBet.status === 'Active' && phase === 'waiting');
    const hasActiveFlying = Boolean(activeBet && activeBet.status === 'Active' && phase === 'flying');
    const isCancelState = hasActiveWaiting || p.queuedForNext;
    const liveCashoutValue = activeBet ? activeBet.amount * (lastMultRef.current || 1) : 0;

    const isCollapsedSpribePanel2 = isSpribe && panelNum === 2 && !showPanel2Body;

    return (
      <div className="rounded-[14px] bg-[#1b1c1d] border border-[#2a2b2f] px-3 pt-2.5 pb-3 shadow-sm">
        {/* Top Segmented Bet / Auto Toggle */}
        <div className={`relative flex justify-center items-center ${isCollapsedSpribePanel2 ? 'mb-0' : 'mb-2.5'}`}>
          <div className="inline-flex rounded-full bg-[#111214] p-0.5 border border-[#242529]">
            {(['Bet', 'Auto'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  if (panelNum === 2 && !showPanel2Body) setShowPanel2Body(true);
                  setPanel((prev) => ({ ...prev, mode: tab }));
                }}
                className={`w-[78px] h-[23px] rounded-full text-[12px] font-medium transition-all focus:outline-none ${
                  p.mode === tab
                    ? 'bg-[#2c2d30] text-white shadow-sm'
                    : 'text-[#8e929b] hover:text-white'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          {isSpribe && panelNum === 2 && (
            <button
              type="button"
              onClick={() => setShowPanel2Body((v) => !v)}
              aria-label={showPanel2Body ? 'Collapse second bet panel' : 'Expand second bet panel'}
              className="absolute right-0 top-1/2 -translate-y-1/2 w-[24px] h-[24px] rounded-[7px] bg-[#24262b] border border-[#343740] text-[#9ea3ae] hover:text-white flex items-center justify-center active:scale-95 transition-transform focus:outline-none"
            >
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                {showPanel2Body ? (
                  <path
                    d="M2.5 6H9.5"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                ) : (
                  <path
                    d="M6 2.5V9.5M2.5 6H9.5"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                )}
              </svg>
            </button>
          )}
        </div>

        {/* Main Controls Grid */}
        {!isCollapsedSpribePanel2 && (
        <div className="flex items-stretch gap-2.5">
          {/* Left Side: Amount Stepper + 2x2 Presets */}
          <div className="w-[44%] flex flex-col justify-between gap-1.5">
            <div className="h-[34px] rounded-full bg-[#0e0f11] border border-[#2d2f34] px-1.5 flex items-center justify-between">
              <button
                type="button"
                disabled={hasActiveWaiting || hasActiveFlying}
                onClick={() => adjustPanelAmount(panelNum, p.amount - 10)}
                aria-label="Decrease bet"
                className="w-[22px] h-[22px] rounded-full border border-[#565961] text-[#c5c8d0] flex items-center justify-center active:scale-90 disabled:opacity-40 focus:outline-none"
              >
                <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
                  <path d="M2 5H8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                </svg>
              </button>

              <input
                type="number"
                inputMode="decimal"
                disabled={hasActiveWaiting || hasActiveFlying}
                value={p.amountStr}
                onChange={(e) => {
                  const raw = e.target.value;
                  const num = Number(raw);
                  setPanel((prev) => ({
                    ...prev,
                    amountStr: raw,
                    amount: Number.isFinite(num) && num >= 0 ? num : prev.amount,
                  }));
                }}
                onBlur={() => adjustPanelAmount(panelNum, p.amount)}
                className="w-full mx-1 bg-transparent text-center text-white text-[14px] font-bold tabular-nums focus:outline-none disabled:opacity-60"
              />

              <button
                type="button"
                disabled={hasActiveWaiting || hasActiveFlying}
                onClick={() => adjustPanelAmount(panelNum, p.amount + 10)}
                aria-label="Increase bet"
                className="w-[22px] h-[22px] rounded-full border border-[#565961] text-[#c5c8d0] flex items-center justify-center active:scale-90 disabled:opacity-40 focus:outline-none"
              >
                <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
                  <path d="M5 2V8M2 5H8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                </svg>
              </button>
            </div>

            {/* 2x2 Quick Stakes (10, 100, 500, 1,000) */}
            <div className="grid grid-cols-2 gap-1.5">
              {[
                { label: '10', val: 10 },
                { label: '100', val: 100 },
                { label: '500', val: 500 },
                { label: '1,000', val: 1000 },
              ].map((preset) => (
                <button
                  key={preset.val}
                  type="button"
                  disabled={hasActiveWaiting || hasActiveFlying}
                  onClick={() => adjustPanelAmount(panelNum, preset.val)}
                  className="h-[22px] rounded-full bg-[#131416] border border-[#26282c] text-[#9fa4ae] text-[12px] font-medium hover:text-white active:scale-95 disabled:opacity-40 focus:outline-none"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Right Side: Giant Green BET / Red CANCEL / Orange CASH OUT CTA */}
          <div className="flex-1 flex flex-col justify-center">
            {p.queuedForNext && (
              <div className="text-center text-[10.5px] text-[#9ea3ae] mb-1 leading-none">
                Waiting for next round
              </div>
            )}

            <button
              type="button"
              disabled={p.busy}
              onClick={() => handlePanelPrimaryAction(panelNum)}
              className={`w-full ${
                p.queuedForNext ? 'h-[68px]' : 'h-[82px]'
              } rounded-[14px] flex flex-col items-center justify-center transition-all active:scale-[0.98] disabled:opacity-70 focus:outline-none ${
                hasActiveFlying
                  ? 'bg-gradient-to-b from-[#e48617] to-[#be6305] border border-[#ffa940]/60 shadow-[0_3px_14px_rgba(228,134,23,0.45)]'
                  : isCancelState
                    ? 'bg-gradient-to-b from-[#dc0e28] to-[#b5051b] border border-[#ff5268]/50 shadow-[0_3px_14px_rgba(220,14,40,0.4)]'
                    : 'bg-gradient-to-b from-[#2db80d] to-[#239607] border border-[#5be33b]/50 shadow-[0_3px_14px_rgba(40,169,9,0.4)]'
              }`}
            >
              {hasActiveFlying ? (
                <>
                  <span className="text-white text-[17px] font-bold tracking-wide leading-tight">
                    {isSpribe ? 'Cash Out' : 'CASH OUT'}
                  </span>
                  <span
                    ref={panelNum === 1 ? cashoutText1Ref : cashoutText2Ref}
                    className="text-white text-[17px] font-bold tabular-nums mt-0.5 leading-tight"
                  >
                    {liveCashoutValue.toFixed(2)} INR
                  </span>
                </>
              ) : isCancelState ? (
                <span className="text-white text-[18px] font-bold tracking-wide">
                  {isSpribe ? 'Cancel' : 'CANCEL'}
                </span>
              ) : (
                <>
                  <span className="text-white text-[18px] font-bold tracking-wide leading-tight">
                    {isSpribe ? 'Bet' : 'BET'}
                  </span>
                  <span className="text-white text-[16px] font-semibold tabular-nums mt-0.5 leading-tight">
                    {p.amount.toFixed(2)} INR
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
        )}

        {/* Auto Mode Bottom Bar */}
        {!isCollapsedSpribePanel2 && p.mode === 'Auto' && (
          <div className="mt-2.5 pt-2.5 border-t border-[#28292e] flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() =>
                setPanel((prev) => ({
                  ...prev,
                  autoPlay: !prev.autoPlay,
                  queuedForNext: !prev.autoPlay ? prev.queuedForNext : false,
                }))
              }
              className={`h-[28px] px-3.5 rounded-full text-[11.5px] font-bold tracking-wide transition-all active:scale-95 focus:outline-none shrink-0 ${
                p.autoPlay
                  ? 'bg-[#cb011a] text-white shadow-sm'
                  : 'bg-[#f9593b] text-white shadow-sm'
              }`}
            >
              {p.autoPlay ? 'STOP AUTO' : 'AUTO PLAY'}
            </button>

            <div className="flex items-center gap-2">
              <span className="text-[#9fa4ae] text-[11.5px] whitespace-nowrap">Auto Cash Out</span>

              {/* Pill Switch */}
              <button
                type="button"
                role="switch"
                aria-checked={p.autoCashoutEnabled}
                onClick={() =>
                  setPanel((prev) => ({ ...prev, autoCashoutEnabled: !prev.autoCashoutEnabled }))
                }
                className={`w-[36px] h-[20px] rounded-full p-0.5 transition-colors flex items-center focus:outline-none ${
                  p.autoCashoutEnabled ? 'bg-[#28a909] justify-end' : 'bg-[#2b2d31] justify-start'
                }`}
              >
                <span className="w-[16px] h-[16px] rounded-full bg-white shadow-sm block" />
              </button>

              {/* Multiplier Input Pill */}
              <div className="w-[66px] h-[26px] rounded-full bg-[#101113] border border-[#2c2e33] px-2 flex items-center justify-between">
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  min={1.01}
                  max={1000}
                  value={p.autoCashoutStr}
                  onChange={(e) => setPanel((prev) => ({ ...prev, autoCashoutStr: e.target.value }))}
                  className="w-[38px] bg-transparent text-white text-[12px] font-semibold tabular-nums focus:outline-none"
                />
                <span className="text-[#8e929b] text-[11.5px] font-medium">x</span>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-[#0b0c0e] overflow-y-auto">
      <div className="w-full max-w-[430px] min-h-dvh bg-[#0e0f11] text-white flex flex-col relative">
        {/* ================================================================= */}
        {/* 1. TOP PLATFORM WRAPPER BAR (< | Gold Coin ₹0.00 | + | Refresh)  */}
        {/* ================================================================= */}
        <header className="sticky top-0 z-40 h-[46px] bg-[#090a0d] px-3 flex items-center justify-between border-b border-[#1c1e24] shrink-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to Home"
            className="p-1 text-white/90 hover:text-white active:scale-95 transition-transform focus:outline-none"
          >
            <ChevronLeft className="w-6 h-6 stroke-[2]" />
          </button>

          <div className="flex items-center gap-2">
            {/* Uploaded Gold Coin Logo cleanly inside Blue Balance Pill */}
            <div className="h-[30px] pl-1 pr-3 rounded-full bg-gradient-to-r from-[#ff7e52] via-[#f9593b] to-[#e6472b] border border-[#ff9a76]/75 flex items-center gap-1.5 shadow-inner">
              <span className="w-[24px] h-[24px] shrink-0 overflow-hidden rounded-full flex items-center justify-center">
                <img
                  src={GAME_COIN_LOGO_URL}
                  alt="Balance Coin"
                  loading="eager"
                  decoding="sync"
                  draggable={false}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-[50%_53%] scale-[1.08] drop-shadow-[0_1px_3px_rgba(255,180,20,0.45)] select-none"
                />
              </span>
              <span className="text-white text-[13px] font-semibold tabular-nums leading-none">
                ₹{balanceValue.toFixed(2)}
              </span>
            </div>

            {/* + Deposit Button */}
            <button
              type="button"
              onClick={onOpenDeposit}
              aria-label="Deposit"
              className="w-[30px] h-[30px] rounded-[9px] bg-[#2b1a16] border border-[#f9593b]/50 text-[#ff8f6b] flex items-center justify-center focus:outline-none"
            >
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                <path
                  d="M7 2.5V11.5M2.5 7H11.5"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            </button>

            {/* Stationary Rectangular Refresh Button */}
            <button
              type="button"
              onClick={handleRefreshBalClick}
              disabled={isRefreshingBal}
              aria-label="Refresh balance"
              className="w-[30px] h-[30px] rounded-[9px] bg-gradient-to-b from-[#ff7e52] to-[#f9593b] text-white flex items-center justify-center shadow-sm focus:outline-none"
            >
              <RectangularRefreshIcon className="w-[17px] h-[12px]" />
            </button>
          </div>
        </header>

        {/* ================================================================= */}
        {/* STAGE 0 (SPRIBE ONLY): POWERED BY SPRIBE + 3 PULSING RED DOTS     */}
        {/* ================================================================= */}
        {introStage === 'spribe-splash' && (
          <div className="flex-1 bg-black flex flex-col items-center justify-center px-6 pb-14">
            <div className="relative w-[218px] h-[100px] overflow-hidden select-none">
              <img
                src={SPRIBE_POWERED_LOGO_URL}
                alt="Powered by SPRIBE Insightful Entertainment"
                loading="eager"
                decoding="sync"
                draggable={false}
                className="spribe-splash-img"
              />
            </div>

            {/* 3 Pulsing Crimson Dots Loader directly under POWERED BY SPRIBE */}
            <div className="mt-5 flex items-center justify-center gap-2.5" aria-label="Loading">
              <span className="spribe-loader-dot spribe-loader-dot-1" />
              <span className="spribe-loader-dot spribe-loader-dot-2" />
              <span className="spribe-loader-dot spribe-loader-dot-3" />
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* STAGE 1: "Connection.." / "Connection..." BLACK SCREEN            */}
        {/* ================================================================= */}
        {introStage === 'connecting' && (
          <div className="flex-1 bg-black flex items-center justify-center px-6">
            <span className="text-[#e3e5eb] text-[15px] font-normal tracking-wide">
              {isSpribe ? 'Connection...' : 'Connection..'}
            </span>
          </div>
        )}

        {/* ================================================================= */}
        {/* STAGE 2: AVIATOR LOGO + RED PROGRESS BAR (0%-100%) + PROVABLY FAIR */}
        {/* ================================================================= */}
        {introStage === 'loading' && (
          <div className="flex-1 bg-black flex flex-col items-center justify-center px-6 pb-16">
            <img
              src={AVIATOR_LOADER_LOGO_URL}
              alt="Aviator"
              loading="eager"
              decoding="sync"
              draggable={false}
              className="w-[225px] max-w-[72%] h-auto object-contain select-none"
            />

            {/* Red Progress Bar + Percentage */}
            <div className="w-full max-w-[330px] mt-3 flex items-center gap-2.5">
              <div className="flex-1 h-[5px] rounded-full bg-[#2b2b2f] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#e50539] transition-all duration-150"
                  style={{ width: `${loadPct}%` }}
                />
              </div>
              <span className="text-[#e50539] text-[13px] font-semibold tabular-nums w-[38px] text-right">
                {loadPct}%
              </span>
            </div>

            {/* Provably Fair Guarantee Text (Verbatim from reference video) */}
            <div className="mt-5 text-center max-w-[345px]">
              <p className="text-[15.5px] leading-snug">
                <span className="text-[#e50539] italic font-extrabold">Aviator</span>{' '}
                <span className="text-white font-semibold">is a 100% provably fair game.</span>
              </p>
              <p className="mt-3 text-[#d7d9df] text-[12px] leading-[1.65]">
                Is you find that the game has modified the game results and submit relevant
                evidence to customer service,you can receive a maximum compensation of 100000 USDT
              </p>
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* STAGE 3: FULL LIVE AVIATOR GAME INTERFACE                         */}
        {/* ================================================================= */}
        {introStage === 'ready' && (
          <div className="flex-1 flex flex-col pb-6 relative">
            {/* Floating In-Game Alert / Cash-Out Toast Banner */}
            {bannerAlert && (
              <div
                className={`fixed top-[54px] left-1/2 -translate-x-1/2 z-[65] w-[calc(100%-24px)] max-w-[404px] rounded-[10px] px-3.5 py-2.5 flex items-center justify-between gap-2 shadow-xl ${
                  bannerAlert.kind === 'error'
                    ? 'bg-[#e51923] text-white'
                    : 'bg-[#198f32] text-white border border-[#46df65]/50'
                }`}
              >
                <div className="text-[12.5px] font-medium leading-snug min-w-0 flex-1">
                  <div>{bannerAlert.text}</div>
                  {bannerAlert.subtext && (
                    <div className="text-[12px] font-semibold opacity-95 mt-0.5">
                      {bannerAlert.subtext}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {bannerAlert.showDepositCta && (
                    <button
                      type="button"
                      onClick={() => {
                        setBannerAlert(null);
                        onOpenDeposit();
                      }}
                      className="px-2.5 py-1 rounded-full bg-white text-[#c8101c] text-[11.5px] font-bold active:scale-95 transition-transform focus:outline-none"
                    >
                      Deposit
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setBannerAlert(null)}
                    className="p-1 text-white/90 hover:text-white focus:outline-none shrink-0"
                    aria-label="Dismiss notification"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* 2. Aviator Sub-Header Bar (Aviator Logo | 0.00 INR | Menu — ? removed in both) */}
            <div className="h-[40px] bg-[#1b1c1d] px-3 flex items-center justify-between border-b border-[#25262a] relative">
              <div className="flex items-center overflow-hidden">
                <img
                  src={AVIATOR_WORDMARK_LOGO_URL}
                  alt="Aviator"
                  loading="eager"
                  decoding="sync"
                  draggable={false}
                  referrerPolicy="no-referrer"
                  className="h-[40px] w-auto object-contain select-none -ml-1.5 block"
                />
              </div>

              <div className="flex items-center gap-2.5">
                <div className="flex items-baseline gap-1 tabular-nums">
                  <span className="text-[#28a909] text-[15px] font-bold">
                    {balanceValue.toFixed(2)}
                  </span>
                  <span className="text-[#9ea3ae] text-[11.5px] font-medium">INR</span>
                </div>

                <button
                  type="button"
                  onClick={() => setShowMenu((v) => !v)}
                  aria-label="Game menu"
                  className="p-1 text-[#8f949f] hover:text-white focus:outline-none"
                >
                  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                    <path
                      d="M3 5H17M3 10H17M3 15H17"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                    />
                  </svg>
                </button>
              </div>

              {/* Hamburger Dropdown Menu */}
              {showMenu && (
                <div className="absolute right-2.5 top-[42px] z-50 w-[210px] rounded-[12px] bg-[#212226] border border-[#32343b] shadow-2xl overflow-hidden text-[13px]">
                  <button
                    type="button"
                    onClick={() => setSoundEnabled((s) => !s)}
                    className="w-full px-3.5 py-2.5 flex items-center justify-between hover:bg-[#2a2c32] border-b border-[#2e3036]"
                  >
                    <span className="text-[#e3e5eb]">Music</span>
                    <span
                      className={`w-[32px] h-[17px] rounded-full p-0.5 flex items-center transition-colors ${
                        soundEnabled ? 'bg-[#28a909] justify-end' : 'bg-[#45474f] justify-start'
                      }`}
                    >
                      <span className="w-[13px] h-[13px] rounded-full bg-white block" />
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowMenu(false);
                      setShowHowToPlay(true);
                    }}
                    className="w-full px-3.5 py-2.5 text-left text-[#e3e5eb] hover:bg-[#2a2c32] border-b border-[#2e3036]"
                  >
                    How to Play
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowMenu(false);
                      setLedgerTab('my');
                    }}
                    className="w-full px-3.5 py-2.5 text-left text-[#e3e5eb] hover:bg-[#2a2c32]"
                  >
                    My Bet History
                  </button>
                </div>
              )}
            </div>

            {/* 3. Multiplier History Ribbon + Collapsible ROUND HISTORY Panel */}
            <div className="relative px-2.5 pt-2 pb-1.5 bg-[#0e0f11]">
              <div className="flex items-center gap-1.5">
                <div className="flex-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar min-h-[24px]">
                  {historyList.length === 0 ? (
                    <span className="text-[11px] text-[#6d717c] px-1">Live rounds starting...</span>
                  ) : (
                    historyList.slice(0, 18).map((item) => (
                      <button
                        type="button"
                        key={item.roundId}
                        onClick={() => setSelectedFairRound(item)}
                        aria-label={`Verify round ${item.roundId} at ${item.crashPoint.toFixed(2)}x`}
                        className={`px-2 py-0.5 rounded-full text-[11.5px] font-bold border shrink-0 cursor-pointer active:scale-95 transition-transform focus:outline-none ${getMultiplierPillClass(
                          item.crashPoint
                        )}`}
                      >
                        {item.crashPoint.toFixed(2)}x
                      </button>
                    ))
                  )}
                </div>

                {/* History Dropdown Toggle Button */}
                <button
                  type="button"
                  onClick={() => setShowRoundHistorySheet((v) => !v)}
                  aria-label="Toggle round history"
                  className={`h-[24px] px-2 rounded-full border flex items-center gap-1 shrink-0 transition-colors focus:outline-none ${
                    showRoundHistorySheet
                      ? 'bg-[#2a2c32] border-[#4d5059] text-white'
                      : 'bg-[#1c1d21] border-[#31333a] text-[#a2a7b2]'
                  }`}
                >
                  <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <circle cx="8" cy="8" r="6.2" stroke="currentColor" strokeWidth="1.5" />
                    <path
                      d="M8 4.6V8.2L10.4 9.6"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                  </svg>
                  <svg
                    width="10"
                    height="10"
                    viewBox="0 0 10 10"
                    fill="none"
                    className={`transition-transform ${showRoundHistorySheet ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  >
                    <path
                      d="M2.2 3.6L5 6.5L7.8 3.6"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
              </div>

              {/* ROUND HISTORY Expanded Sheet */}
              {showRoundHistorySheet && (
                <div
                  className={`absolute left-2.5 right-2.5 top-[34px] z-40 rounded-[12px] p-3 shadow-2xl border ${
                    isSpribe
                      ? 'bg-[#1a1c21]/95 backdrop-blur-sm border-[#343844]'
                      : 'bg-[#1e2025] border-[#343740]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2.5">
                    <span className="text-[#c5c9d2] text-[12px] font-semibold tracking-wider uppercase">
                      ROUND HISTORY
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowRoundHistorySheet(false)}
                      className="text-[#9ca1ac] hover:text-white p-0.5 focus:outline-none"
                      aria-label="Close round history"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  {historyList.length === 0 ? (
                    <div className="py-5 text-center text-[#777b86] text-[12px]">
                      No completed rounds yet.
                    </div>
                  ) : (
                    <div className="grid grid-cols-6 gap-1.5 max-h-[210px] overflow-y-auto">
                      {historyList.slice(0, 18).map((item) => (
                        <button
                          type="button"
                          key={item.roundId}
                          onClick={() => {
                            setShowRoundHistorySheet(false);
                            setSelectedFairRound(item);
                          }}
                          aria-label={`Verify round ${item.roundId} at ${item.crashPoint.toFixed(2)}x`}
                          className={`h-[22px] rounded-full text-[11px] font-bold border flex items-center justify-center cursor-pointer active:scale-95 transition-transform focus:outline-none ${getMultiplierPillClass(
                            item.crashPoint
                          )}`}
                        >
                          {item.crashPoint.toFixed(2)}x
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 4. MAIN FLIGHT CANVAS STAGE */}
            <div className="px-2.5">
              {/* Round ID & Real Ping Metadata Row (Classic Aviator only; SPRIBE stage sits flush) */}
              {!isSpribe && (
                <div className="flex items-center justify-between px-1 pb-1 text-[11px] text-[#7c808b]">
                  <button
                    type="button"
                    onClick={() => handleCopyText(gameState?.roundId || '', 'Round ID copied')}
                    className="inline-flex items-center gap-1 hover:text-[#c7cbd4] focus:outline-none"
                  >
                    <span>Round ID: {gameState?.roundId || '—'}</span>
                    <Copy className="w-3 h-3" />
                  </button>
                  <span className="tabular-nums">Ping:{pingMs}ms</span>
                </div>
              )}

              {/* Flight Stage Container (High-DPI Canvas Sunburst, Crimson Curve, Radial Glow & 1.22x Plane) */}
              <div
                ref={stageRef}
                className="relative w-full aspect-[16/10.2] min-h-[200px] rounded-[16px] bg-[#101114] border border-[#262830] overflow-hidden select-none shadow-[0_12px_30px_rgba(0,0,0,0.65)]"
                style={{ isolation: 'isolate', contain: 'layout paint style' }}
              >
                {/* High-DPI Canvas Layer: Sunburst Rays + Ambient Radial Glow + Crimson Curve */}
                <canvas
                  ref={canvasRef}
                  className="absolute inset-0 w-full h-full block z-[1] pointer-events-none"
                />

                {/* 1.22x Scaled Plane SVG Layer Anchored at Tail/Landing Gear */}
                <div
                  ref={planeWrapperRef}
                  className="absolute top-0 left-0 z-[5] pointer-events-none will-change-transform"
                  style={{
                    width: '116px',
                    height: `${(116 * STAGE_PLANE_ASPECT).toFixed(1)}px`,
                    transformOrigin: '15.91% 93.27%',
                    opacity: 1,
                  }}
                >
                  <AviatorPlaneSvg className="w-full h-full overflow-visible" />
                </div>

                {/* Center Stage Overlays */}
                <div className="absolute inset-0 z-[10] flex flex-col items-center justify-center pointer-events-none p-3">
                  {/* WAITING PHASE CENTER: Permanently mounted (visibility-toggled) so UFC & SPRIBE logos paint on Frame 1 with 0ms delay */}
                  <div
                    className={`flex flex-col items-center gap-1.5 w-full max-w-[280px] text-center ${
                      phase === 'waiting' ? 'opacity-100' : 'opacity-0 invisible absolute'
                    }`}
                  >
                    <img
                      src={AVIATOR_UFC_PARTNER_URL}
                      alt="UFC Aviator Official Partners"
                      loading="eager"
                      decoding="sync"
                      draggable={false}
                      className="w-[152px] h-auto object-contain select-none drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)]"
                    />

                    {/* Red Countdown Loader Bar (GPU scaleX driven) */}
                    <div className="w-[192px] h-[4.5px] rounded-full bg-[#2a2c32] overflow-hidden my-0.5">
                      <div
                        ref={waitingBarFillRef}
                        className="w-full h-full rounded-full bg-[#e51937] will-change-transform"
                        style={{ transform: 'scaleX(1)', transformOrigin: 'left center' }}
                      />
                    </div>

                    {/* SPRIBE Official Game Badge Card */}
                    <div className="rounded-[11px] bg-[#101e11]/95 border-[1.5px] border-[#3b6336] px-4 py-1.5 flex flex-col items-center gap-1 shadow-[0_8px_20px_rgba(0,0,0,0.6)]">
                      <div className="flex items-center justify-center gap-1.5">
                        <img
                          src={AVIATOR_SPRIBE_S_URL}
                          alt="SPRIBE"
                          loading="eager"
                          decoding="sync"
                          draggable={false}
                          className="w-[19px] h-[19px] object-contain shrink-0 select-none"
                        />
                        <span className="text-white text-[15px] font-extrabold tracking-[0.06em] leading-none">
                          SPRIBE
                        </span>
                      </div>

                      <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-[#447a42] bg-[#18341a]/80">
                        <span className="text-[#e7f2e8] text-[10px] font-semibold leading-none">
                          Official Game
                        </span>
                        <svg width="13" height="13" viewBox="0 0 20 20" aria-hidden="true">
                          <circle cx="10" cy="10" r="9.5" fill="#22C55E" />
                          <path
                            d="M5.8 10.2L8.6 13L14.4 7.2"
                            fill="none"
                            stroke="#081C0E"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </div>

                      <span className="text-[#9ca3af] text-[9.5px] leading-none">
                        {isSpribe ? 'Since 2019' : 'Since 2018'}
                      </span>
                    </div>
                  </div>

                  {/* FLYING PHASE CENTER: Giant Bold White Multiplier */}
                  {phase === 'flying' && (
                    <span
                      ref={flyingMultTextRef}
                      className="text-white font-extrabold leading-none tracking-[-0.025em] tabular-nums"
                      style={{
                        fontSize: 'clamp(2.55rem, 11.8vw, 4rem)',
                        textShadow: '0 4px 20px rgba(0, 0, 0, 0.8)',
                      }}
                    >
                      {lastMultRef.current.toFixed(2)}x
                    </span>
                  )}

                  {/* CRASHED PHASE CENTER: FLEW AWAY! + Giant Crimson Crash Multiplier */}
                  {phase === 'crashed' && (
                    <div className="flex flex-col items-center gap-1 text-center">
                      <span
                        className="text-white font-bold tracking-[0.04em] uppercase"
                        style={{
                          fontSize: 'clamp(0.92rem, 3.6vw, 1.2rem)',
                          textShadow: '0 2px 10px rgba(0, 0, 0, 0.85)',
                        }}
                      >
                        FLEW AWAY!
                      </span>
                      <span
                        className="text-[#e51937] font-extrabold leading-none tabular-nums"
                        style={{
                          fontSize: 'clamp(2.55rem, 11.8vw, 4rem)',
                          textShadow: '0 4px 20px rgba(0, 0, 0, 0.85)',
                        }}
                      >
                        {(gameState?.crashPoint ?? lastMultRef.current).toFixed(2)}x
                      </span>
                    </div>
                  )}
                </div>

                {/* Bottom-Right Live Players Pill (Real Server Active Count) */}
                <div className="absolute right-2.5 bottom-2 z-[15] inline-flex items-center gap-1.5 py-[3px] pr-[9px] pl-[4px] rounded-full bg-[#101216]/85 border border-white/10 pointer-events-none">
                  <div className="flex items-center -space-x-1.5">
                    {[0, 3, 5].map((idx) => (
                      <div
                        key={idx}
                        className="w-[19px] h-[19px] rounded-full border-[1.5px] border-[#14161b] overflow-hidden flex items-center justify-center"
                      >
                        <PlayerAvatarSvg index={idx} />
                      </div>
                    ))}
                  </div>
                  <span className="text-[#e5e7eb] text-[12px] font-bold tabular-nums leading-none">
                    {gameState?.allBetsCount ?? 0}
                  </span>
                </div>
              </div>
            </div>

            {/* 5. DUAL INDEPENDENT BET PANELS (Panel 1 & Panel 2) */}
            <div className="px-2.5 mt-2.5 flex flex-col gap-2">
              {renderBetPanel(1)}
              {renderBetPanel(2)}
            </div>

            {/* 6. BOTTOM LIVE BETS LEDGER */}
            <div className="px-2.5 mt-2.5">
              <div className="rounded-[14px] bg-[#1b1c1d] border border-[#28292e] overflow-hidden">
                {/* Top Segmented Tabs */}
                <div className="p-2 flex justify-center">
                  <div className="w-full max-w-[310px] grid grid-cols-3 rounded-full bg-[#111214] p-0.5 border border-[#242529]">
                    {(isSpribe
                      ? [
                          { id: 'all' as const, label: 'All Bets' },
                          { id: 'previous' as const, label: 'Previous' },
                          { id: 'top' as const, label: 'Top' },
                        ]
                      : [
                          { id: 'all' as const, label: 'All Bets' },
                          { id: 'my' as const, label: 'My Bets' },
                          { id: 'top' as const, label: 'Top' },
                        ]
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setLedgerTab(t.id)}
                        className={`h-[26px] rounded-full text-[12px] font-medium transition-all focus:outline-none ${
                          ledgerTab === t.id
                            ? 'bg-[#2c2d30] text-white shadow-sm'
                            : 'text-[#8e929b] hover:text-white'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* ALL BETS TAB */}
                {ledgerTab === 'all' && (
                  <div className="px-2.5 pb-2.5">
                    {isSpribe ? (
                      <div className="px-1.5 pb-2.5 border-b border-[#28292e] flex items-center justify-between gap-2">
                        <div className="flex flex-col gap-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <div className="flex items-center -space-x-1.5">
                              {[0, 3, 5].map((idx) => (
                                <div
                                  key={idx}
                                  className="w-[20px] h-[20px] rounded-full border-[1.5px] border-[#1b1c1d] overflow-hidden flex items-center justify-center"
                                >
                                  <PlayerAvatarSvg index={idx} />
                                </div>
                              ))}
                            </div>
                            <span className="text-white text-[12.5px] font-bold tabular-nums">
                              {gameState?.allBetsCount ?? 0}/
                              {gameState?.allBetsTotalCount ?? gameState?.allBetsCount ?? 0} Bets
                            </span>
                          </div>
                          <div className="w-[106px] h-[3px] rounded-full bg-[#2a2d34] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#28a909] transition-all duration-300"
                              style={{
                                width: `${Math.min(
                                  100,
                                  Math.round(
                                    ((gameState?.allBetsCount ?? 0) /
                                      Math.max(
                                        1,
                                        gameState?.allBetsTotalCount ?? gameState?.allBetsCount ?? 1
                                      )) *
                                      100
                                  )
                                )}%`,
                              }}
                            />
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="text-white text-[14px] font-bold tabular-nums leading-tight">
                            {formatInrPlain(gameState?.totalWinAmount ?? 0)}
                          </div>
                          <div className="text-[#8e929b] text-[10.5px] leading-tight mt-0.5">
                            Total win INR
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="px-1 pb-2 border-b border-[#28292e]">
                        <div className="text-[#c7cbd4] text-[12px] font-semibold tracking-wide">
                          ALL BETS
                        </div>
                        <div className="text-white text-[14px] font-bold tabular-nums leading-tight mt-0.5">
                          {gameState?.allBetsCount ?? 0}
                        </div>
                      </div>
                    )}

                    {/* Table Column Headers */}
                    <div className="grid grid-cols-[1.2fr_1fr_0.75fr_1fr] px-2 py-2 text-[11px] text-[#7c808b]">
                      <span>{isSpribe ? 'Player' : 'User'}</span>
                      <span className="text-right">Bet INR</span>
                      <span className="text-center">X</span>
                      <span className="text-right">{isSpribe ? 'Win INR' : 'Cash out INR'}</span>
                    </div>

                    {/* Live Rows */}
                    <div className="flex flex-col gap-1 max-h-[340px] overflow-y-auto">
                      {(gameState?.allBets ?? []).map((entry: AviatorLiveBetEntry) => {
                        const won = entry.cashoutMultiplier !== null && entry.cashoutAmount !== null;
                        return (
                          <div
                            key={entry.id}
                            className={`grid grid-cols-[1.2fr_1fr_0.75fr_1fr] items-center px-2 py-1.5 rounded-[8px] text-[12px] ${
                              won
                                ? 'bg-[#122a17] border border-[#235c2c]'
                                : entry.isCurrentUser
                                  ? 'bg-[#2a1d19] border border-[#f9593b]/45'
                                  : 'bg-[#131416]'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <PlayerAvatarSvg index={entry.avatarIndex} />
                              <span
                                className={`truncate ${
                                  entry.isCurrentUser ? 'text-[#55b4ff] font-semibold' : 'text-[#b5b9c4]'
                                }`}
                              >
                                {entry.maskedUser}
                              </span>
                            </div>

                            <div className="text-right text-white font-medium tabular-nums">
                              {formatInrPlain(entry.betAmount)}
                            </div>

                            <div className="flex justify-center">
                              {won && entry.cashoutMultiplier !== null ? (
                                <span
                                  className={`px-1.5 py-0.5 rounded-full text-[10.5px] font-bold border ${getMultiplierPillClass(
                                    entry.cashoutMultiplier
                                  )}`}
                                >
                                  {entry.cashoutMultiplier.toFixed(2)}x
                                </span>
                              ) : (
                                <span className="text-[#565963]">—</span>
                              )}
                            </div>

                            <div className="text-right font-semibold tabular-nums">
                              {won && entry.cashoutAmount !== null ? (
                                <span className="text-[#3cd959]">
                                  {formatInrPlain(entry.cashoutAmount)}
                                </span>
                              ) : (
                                <span className="text-[#565963]">—</span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* PREVIOUS ROUND TAB (SPRIBE Aviator) */}
                {ledgerTab === 'previous' && (
                  <div className="px-2.5 pb-2.5">
                    {!gameState?.previousRound ? (
                      <div className="py-10 text-center text-[#777b86] text-[12.5px]">
                        Waiting for previous round result...
                      </div>
                    ) : (
                      <>
                        <div className="py-2.5 border-b border-[#28292e] flex flex-col items-center justify-center gap-1">
                          <span className="text-[#8e929b] text-[11px] font-medium">
                            Round Result
                          </span>
                          <span
                            className={`px-3 py-0.5 rounded-full text-[13px] font-extrabold border tabular-nums ${getMultiplierPillClass(
                              gameState.previousRound.crashPoint
                            )}`}
                          >
                            {gameState.previousRound.crashPoint.toFixed(2)}x
                          </span>
                        </div>

                        <div className="grid grid-cols-[1.2fr_1fr_0.75fr_1fr] px-2 py-2 text-[11px] text-[#7c808b]">
                          <span>Player</span>
                          <span className="text-right">Bet INR</span>
                          <span className="text-center">X</span>
                          <span className="text-right">Win INR</span>
                        </div>

                        <div className="flex flex-col gap-1 max-h-[340px] overflow-y-auto">
                          {gameState.previousRound.bets.map((entry: AviatorLiveBetEntry) => {
                            const won =
                              entry.cashoutMultiplier !== null && entry.cashoutAmount !== null;
                            return (
                              <div
                                key={entry.id}
                                className={`grid grid-cols-[1.2fr_1fr_0.75fr_1fr] items-center px-2 py-1.5 rounded-[8px] text-[12px] ${
                                  won
                                    ? 'bg-[#122a17] border border-[#235c2c]'
                                    : entry.isCurrentUser
                                      ? 'bg-[#2a1d19] border border-[#f9593b]/45'
                                      : 'bg-[#131416]'
                                }`}
                              >
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <PlayerAvatarSvg index={entry.avatarIndex} />
                                  <span
                                    className={`truncate ${
                                      entry.isCurrentUser
                                        ? 'text-[#55b4ff] font-semibold'
                                        : 'text-[#b5b9c4]'
                                    }`}
                                  >
                                    {entry.maskedUser}
                                  </span>
                                </div>
                                <div className="text-right text-white font-medium tabular-nums">
                                  {formatInrPlain(entry.betAmount)}
                                </div>
                                <div className="flex justify-center">
                                  {won && entry.cashoutMultiplier !== null ? (
                                    <span
                                      className={`px-1.5 py-0.5 rounded-full text-[10.5px] font-bold border ${getMultiplierPillClass(
                                        entry.cashoutMultiplier
                                      )}`}
                                    >
                                      {entry.cashoutMultiplier.toFixed(2)}x
                                    </span>
                                  ) : (
                                    <span className="text-[#565963]">—</span>
                                  )}
                                </div>
                                <div className="text-right font-semibold tabular-nums">
                                  {won && entry.cashoutAmount !== null ? (
                                    <span className="text-[#3cd959]">
                                      {formatInrPlain(entry.cashoutAmount)}
                                    </span>
                                  ) : (
                                    <span className="text-[#565963]">—</span>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </>
                    )}
                  </div>
                )}

                {/* MY BETS TAB (Real Firestore Persisted User Bets) */}
                {ledgerTab === 'my' && (
                  <div className="px-2.5 pb-3">
                    <div className="grid grid-cols-[0.95fr_1fr_0.75fr_1fr] px-2 py-2 text-[11px] text-[#7c808b] border-b border-[#28292e]">
                      <span>Date</span>
                      <span className="text-right">Bet, INR</span>
                      <span className="text-center">X</span>
                      <span className="text-right">Cash out, INR</span>
                    </div>

                    {(gameState?.myBets ?? []).length === 0 ? (
                      <div className="py-10 text-center text-[#777b86] text-[12.5px]">
                        No bets placed yet.
                      </div>
                    ) : (
                      <div className="mt-1.5 flex flex-col gap-1 max-h-[340px] overflow-y-auto">
                        {(gameState?.myBets ?? []).map((b: AviatorMyBetRecord) => {
                          const isWin = b.status === 'CashedOut';
                          return (
                            <div
                              key={b.id}
                              className={`w-full grid grid-cols-[0.95fr_1fr_0.75fr_1fr] items-center px-2 py-2 rounded-[8px] text-[12px] text-left ${
                                isWin
                                  ? 'bg-[#122a17] border border-[#235c2c]'
                                  : 'bg-[#131416] border border-transparent'
                              }`}
                            >
                              <div className="text-[#9fa4ae] text-[11px] leading-tight">
                                <div>{b.timeStr}</div>
                                <div className="text-[10px] text-[#6d717c]">{b.dateStr}</div>
                              </div>
                              <div className="text-right text-white font-medium tabular-nums">
                                {formatInrPlain(b.betAmount)}
                              </div>
                              <div className="flex justify-center">
                                {isWin ? (
                                  <span
                                    className={`px-1.5 py-0.5 rounded-full text-[10.5px] font-bold border ${getMultiplierPillClass(
                                      b.cashoutMultiplier
                                    )}`}
                                  >
                                    {b.cashoutMultiplier.toFixed(2)}x
                                  </span>
                                ) : b.status === 'Active' ? (
                                  <span className="text-[#f5b041] text-[10.5px] font-semibold">
                                    Live
                                  </span>
                                ) : (
                                  <span className="text-[#787c87]">—</span>
                                )}
                              </div>
                              <div className="text-right font-semibold tabular-nums">
                                {isWin ? (
                                  <span className="text-[#3cd959]">
                                    {formatInrPlain(b.payoutAmount)}
                                  </span>
                                ) : (
                                  <span className="text-[#787c87]">—</span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* TOP TAB (Matches video 00:21: X | Win | Rounds + Day | Month | Year) */}
                {ledgerTab === 'top' && (
                  <div className="px-2.5 pb-3">
                    <div className="grid grid-cols-3 rounded-full bg-[#111214] p-0.5 border border-[#242529] mb-2">
                      {(['Win', 'X', 'Rounds'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setTopSubTab(st)}
                          className={`h-[24px] rounded-full text-[11.5px] font-medium focus:outline-none ${
                            topSubTab === st ? 'bg-[#2c2d30] text-white' : 'text-[#8e929b]'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 mb-2.5">
                      {(['Day', 'Month', 'Year'] as const).map((tf) => (
                        <button
                          key={tf}
                          type="button"
                          onClick={() => setTopPeriod(tf)}
                          className={`h-[24px] rounded-full text-[11.5px] font-medium border focus:outline-none ${
                            topPeriod === tf
                              ? 'bg-[#25272c] border-[#42454f] text-white'
                              : 'bg-[#141518] border-[#23252a] text-[#848894]'
                          }`}
                        >
                          {tf}
                        </button>
                      ))}
                    </div>

                    {filteredTopWins.length === 0 ? (
                      <div className="py-10 text-center text-[#777b86] text-[12.5px]">
                        No top wins recorded yet.
                      </div>
                    ) : (
                      <div className="flex flex-col gap-2">
                        {filteredTopWins.map((row) => (
                          <div
                            key={row.id}
                            className="rounded-[10px] bg-[#131416] border border-[#26282e] p-2.5"
                          >
                            <div className="flex items-center gap-2 mb-2">
                              <PlayerAvatarSvg index={row.avatarIndex} />
                              <div>
                                <div className="text-white text-[12px] font-semibold leading-tight">
                                  {row.maskedUser}
                                </div>
                                <div className="text-[#787c87] text-[10.5px]">{row.dateLabel}</div>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-y-1.5 text-[11.5px]">
                              <div className="flex items-center justify-between pr-2">
                                <span className="text-[#888c96]">Bet INR</span>
                                <span className="text-white font-semibold tabular-nums">
                                  {formatInrPlain(row.betAmount)}
                                </span>
                              </div>
                              <div className="flex items-center justify-between pl-2">
                                <span className="text-[#888c96]">Result</span>
                                <span
                                  className={`font-bold tabular-nums ${getMultiplierTextColor(
                                    row.resultMultiplier
                                  )}`}
                                >
                                  {row.resultMultiplier.toLocaleString('en-US', {
                                    minimumFractionDigits: 2,
                                    maximumFractionDigits: 2,
                                  })}
                                  x
                                </span>
                              </div>
                              <div className="flex items-center justify-between pr-2">
                                <span className="text-[#888c96]">Win INR</span>
                                <span className="text-white font-semibold tabular-nums">
                                  {formatInrPlain(row.winAmount)}
                                </span>
                              </div>
                              <div className="flex items-center justify-between pl-2">
                                <span className="text-[#888c96]">Round max.</span>
                                <span
                                  className={`font-bold tabular-nums ${getMultiplierTextColor(
                                    row.roundMaxMultiplier
                                  )}`}
                                >
                                  {row.roundMaxMultiplier.toLocaleString('en-US', {
                                    minimumFractionDigits: 2,
                                    maximumFractionDigits: 2,
                                  })}
                                  x
                                </span>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* SPRIBE Footer Strip (Provably Fair Game + Powered by SPRIBE — NO Verify Now button) */}
                {isSpribe && (
                  <div className="px-3 py-2 bg-[#141518] border-t border-[#26282e] flex items-center justify-between text-[11px] text-[#8d919c]">
                    <div className="inline-flex items-center gap-1.5">
                      <svg width="14" height="14" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                        <path
                          d="M10 2L16.5 4.8V9.6C16.5 13.7 13.7 17.2 10 18.4C6.3 17.2 3.5 13.7 3.5 9.6V4.8L10 2Z"
                          fill="#1c4a26"
                          stroke="#2ec855"
                          strokeWidth="1.4"
                        />
                        <path
                          d="M7.2 10.2L9.1 12.1L13.1 8.1"
                          stroke="#3ce265"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                      <span className="text-[#b8bcc7] font-medium">Provably Fair Game</span>
                    </div>
                    <div className="inline-flex items-center gap-1">
                      <span className="text-[#787c87]">Powered by</span>
                      <span className="text-[#d6d9e0] font-extrabold tracking-wider">SPRIBE</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* HOW TO PLAY HELP MODAL                                            */}
        {/* ================================================================= */}
        {showHowToPlay && (
          <div
            className="fixed inset-0 z-[75] flex items-center justify-center bg-black/75 px-4"
            role="dialog"
            aria-modal="true"
            aria-label="How to play Aviator"
          >
            <div className="w-full max-w-[376px] rounded-[14px] bg-[#1e2024] border border-[#34373f] overflow-hidden shadow-2xl">
              <div className="px-4 py-3 bg-[#24262b] flex items-center justify-between border-b border-[#31343c]">
                <h3 className="text-white text-[15px] font-semibold">How to Play Aviator</h3>
                <button
                  type="button"
                  onClick={() => setShowHowToPlay(false)}
                  aria-label="Close"
                  className="text-[#9fa4ae] hover:text-white p-0.5 focus:outline-none"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-4 flex flex-col gap-3 text-[12.5px] text-[#c7cbd4] leading-relaxed">
                <div className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#e50539] text-white text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <p>
                    Place one or two independent bets before the plane takes off (minimum ₹10.00).
                    You can also enable <strong className="text-white">Auto Play</strong> and{' '}
                    <strong className="text-white">Auto Cash Out</strong>.
                  </p>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#e50539] text-white text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <p>
                    Watch the multiplier rise as the plane climbs. Press{' '}
                    <strong className="text-[#f59e0b]">CASH OUT</strong> before the plane flies away
                    to lock in your bet multiplied by the live multiplier.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowHowToPlay(false)}
                  className="mt-1 w-full h-[38px] rounded-full bg-[#28a909] text-white font-semibold text-[13.5px] active:scale-[0.98] focus:outline-none"
                >
                  Got it
                </button>
              </div>
            </div>
          </div>
        )}
        {/* ================================================================= */}
        {/* ROUND SEED DETAILS MODAL (Exact match on round multiplier tap)    */}
        {/* ================================================================= */}
        {selectedFairRound && (() => {
          const crashVal = selectedFairRound.crashPoint;
          const serverSeedVal = selectedFairRound.serverSeed || '';
          const combinedHashVal =
            selectedFairRound.combinedHash ||
            selectedFairRound.digest ||
            selectedFairRound.sha256Hash ||
            '';
          const hex13Val =
            selectedFairRound.hex13 || (combinedHashVal ? combinedHashVal.slice(0, 13) : '');
          const decimalVal =
            selectedFairRound.decimal !== undefined && selectedFairRound.decimal !== null
              ? String(selectedFairRound.decimal)
              : hex13Val
                ? String(Number.parseInt(hex13Val, 16))
                : '0';
          const playerSeedsList =
            selectedFairRound.playerSeeds && selectedFairRound.playerSeeds.length === 3
              ? selectedFairRound.playerSeeds
              : [
                  {
                    maskedUser: '1***1',
                    avatarIndex: 0,
                    seed: selectedFairRound.clientSeed || '',
                  },
                  {
                    maskedUser: '1***1',
                    avatarIndex: 3,
                    seed: selectedFairRound.clientSeed || '',
                  },
                  {
                    maskedUser: '1***1',
                    avatarIndex: 4,
                    seed: selectedFairRound.clientSeed || '',
                  },
                ];

          return (
            <div
              className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 px-2.5 py-4"
              role="dialog"
              aria-modal="true"
              aria-label={`ROUND ${selectedFairRound.roundId}`}
              onClick={() => setSelectedFairRound(null)}
            >
              <div
                className="w-full max-w-[396px] max-h-[88dvh] flex flex-col rounded-[10px] bg-[#1b1c1d] overflow-hidden shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                {/* Header */}
                <div className="h-[48px] px-3.5 bg-[#2c2d30] flex items-center justify-between gap-2 shrink-0">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-white text-[15.5px] font-normal tracking-[0.01em] whitespace-nowrap">
                      ROUND {selectedFairRound.roundId}
                    </span>
                    <span
                      className={`px-2.5 py-[2px] rounded-full bg-[#131416] text-[12.5px] font-bold tabular-nums shrink-0 ${getMultiplierTextColor(
                        crashVal
                      )}`}
                    >
                      {crashVal.toFixed(2)}x
                    </span>
                    <span className="text-[#e1e4ea] text-[14.5px] font-normal tabular-nums whitespace-nowrap">
                      {selectedFairRound.timeStr}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedFairRound(null)}
                    aria-label="Close"
                    className="text-[#8e9299] hover:text-white p-1 focus:outline-none shrink-0"
                  >
                    <X className="w-[18px] h-[18px] stroke-[2.8]" />
                  </button>
                </div>

                {/* Scrollable Body (block layout prevents vertical flex-shrink clipping) */}
                <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pt-4 pb-5">
                  {/* Server Seed */}
                  <div className="flex items-start gap-3">
                    <svg
                      viewBox="0 0 36 36"
                      className="w-[34px] h-[34px] shrink-0 mt-0.5 text-[#d4d8df]"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <rect x="4" y="4" width="28" height="10" rx="1.6" />
                      <circle cx="9" cy="9" r="1.4" />
                      <path d="M18.5 8h1.5m2 0h1.5m2 0h1.5M18.5 10.5h1.5m2 0h1.5m2 0h1.5" />
                      <rect x="4" y="14" width="28" height="10" rx="1.6" />
                      <circle cx="9" cy="19" r="1.4" />
                      <path d="M18.5 18h1.5m2 0h1.5m2 0h1.5M18.5 20.5h1.5m2 0h1.5m2 0h1.5" />
                      <path d="M18 24v4.5M5 30.5h11M20 30.5h11" />
                      <circle cx="18" cy="30.5" r="2" />
                    </svg>
                    <div className="min-w-0">
                      <div className="text-white text-[14.5px] font-normal leading-tight">
                        Server Seed:
                      </div>
                      <div className="text-[#8a8e96] text-[13.5px] font-normal leading-snug mt-0.5">
                        Generated on our side
                      </div>
                    </div>
                  </div>
                  <div
                    onClick={() => handleCopyText(serverSeedVal, 'Copied')}
                    className="mt-3 w-full rounded-[8px] bg-[#131415] px-3.5 py-3 overflow-x-auto cursor-pointer"
                  >
                    <span className="inline-block min-w-full text-center text-white text-[14px] leading-[1.4] font-normal tracking-[0.01em] whitespace-nowrap select-all">
                      {serverSeedVal}
                    </span>
                  </div>

                  {/* Client Seed */}
                  <div className="mt-5 flex items-start gap-3">
                    <svg
                      viewBox="0 0 36 36"
                      className="w-[34px] h-[34px] shrink-0 mt-0.5 text-[#d4d8df]"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <rect x="6" y="7" width="24" height="16" rx="1.5" />
                      <rect x="8.5" y="9.5" width="19" height="11" rx="0.6" />
                      <path d="M6 23l-3 5.5A1 1 0 0 0 3.9 30h28.2a1 1 0 0 0 .9-1.5L30 23" />
                      <path d="M15 26.8h6" />
                    </svg>
                    <div className="min-w-0">
                      <div className="text-white text-[14.5px] font-normal leading-tight">
                        Client Seed:
                      </div>
                      <div className="text-[#8a8e96] text-[13.5px] font-normal leading-snug mt-0.5">
                        Generated on players side
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-col gap-2">
                    {playerSeedsList.map((p, idx) => (
                      <div
                        key={`pseed-${idx}`}
                        onClick={() => handleCopyText(p.seed, 'Copied')}
                        className="rounded-[8px] bg-[#131415] px-3.5 py-2.5 flex flex-col items-center gap-1.5 cursor-pointer"
                      >
                        <div className="flex items-center justify-center gap-2.5">
                          <span className="text-[#8a8e96] text-[13.5px] font-normal">
                            Player N{idx + 1}:
                          </span>
                          <div className="w-[26px] h-[26px] rounded-full overflow-hidden shrink-0 flex items-center justify-center">
                            <PlayerAvatarSvg index={p.avatarIndex} size={26} />
                          </div>
                          <span className="text-white text-[14px] font-bold tracking-[0.01em]">
                            {p.maskedUser}
                          </span>
                        </div>
                        <div className="w-full overflow-x-auto text-center">
                          <span className="inline-flex items-center justify-center gap-2 whitespace-nowrap">
                            <span className="text-[#8a8e96] text-[13.5px] font-normal shrink-0">
                              Seed:
                            </span>
                            <span className="text-white text-[14px] leading-[1.35] font-normal tracking-[0.01em] select-all">
                              {p.seed}
                            </span>
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Combined SHA512 Hash */}
                  <div className="mt-5 flex items-start gap-3">
                    <svg
                      viewBox="0 0 38 38"
                      className="w-[36px] h-[36px] shrink-0 mt-0.5 text-[#d4d8df]"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.45"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M19 8.5l10 4v8.2c0 6.2-4.3 10.6-10 12.8-5.7-2.2-10-6.6-10-12.8v-8.2l10-4z" />
                      <rect x="14.5" y="19.5" width="9" height="7" rx="1.2" />
                      <path d="M16.4 19.5v-2.4a2.6 2.6 0 0 1 5.2 0v2.4" />
                      <circle cx="19" cy="22.8" r="0.9" fill="currentColor" />
                      <path d="M19 23.7v1.2" />
                      <path d="M9 13.5L5.5 10.5H4" />
                      <circle cx="3.2" cy="10.5" r="1.2" />
                      <path d="M13 10.8L10.5 7.5" />
                      <circle cx="9.8" cy="6.6" r="1.2" />
                      <path d="M29 13.5l3.5-3H34" />
                      <circle cx="34.8" cy="10.5" r="1.2" />
                      <path d="M25 10.8l2.5-3.3" />
                      <circle cx="28.2" cy="6.6" r="1.2" />
                    </svg>
                    <div className="min-w-0">
                      <div className="text-white text-[14.5px] font-normal leading-tight">
                        Combined SHA512 Hash:
                      </div>
                      <div className="text-[#8a8e96] text-[13px] font-normal leading-[1.35] mt-0.5">
                        Above seeds combined and converted to SHA512 Hash. This is your game result
                      </div>
                    </div>
                  </div>
                  <div
                    onClick={() => handleCopyText(combinedHashVal, 'Copied')}
                    className="mt-3 w-full rounded-[8px] bg-[#131415] px-3.5 py-3 overflow-x-auto cursor-pointer"
                  >
                    <span className="inline-block min-w-full text-center text-white text-[13.5px] leading-[1.4] font-normal tracking-[0.01em] whitespace-nowrap select-all">
                      {combinedHashVal}
                    </span>
                  </div>

                  {/* Hex / Decimal / Result */}
                  <div className="mt-4 flex flex-col gap-3">
                    <div>
                      <div className="text-[#8a8e96] text-[13.5px] font-normal text-center mb-1.5">
                        Hex:
                      </div>
                      <div
                        onClick={() => handleCopyText(hex13Val, 'Copied')}
                        className="rounded-[8px] bg-[#131415] px-3.5 py-2.5 text-center cursor-pointer"
                      >
                        <span className="text-white text-[14px] leading-[1.4] font-normal tabular-nums select-all">
                          {hex13Val}
                        </span>
                      </div>
                    </div>

                    <div>
                      <div className="text-[#8a8e96] text-[13.5px] font-normal text-center mb-1.5">
                        Decimal:
                      </div>
                      <div
                        onClick={() => handleCopyText(decimalVal, 'Copied')}
                        className="rounded-[8px] bg-[#131415] px-3.5 py-2.5 text-center cursor-pointer"
                      >
                        <span className="text-white text-[14px] leading-[1.4] font-normal tabular-nums select-all">
                          {decimalVal}
                        </span>
                      </div>
                    </div>

                    <div>
                      <div className="text-[#8a8e96] text-[13.5px] font-normal text-center mb-1.5">
                        Result:
                      </div>
                      <div className="rounded-[8px] bg-[#131415] px-3.5 py-2.5 text-center">
                        <span className="text-white text-[14px] leading-[1.4] font-normal tabular-nums">
                          {crashVal.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
};
