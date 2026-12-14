import { homeMediaUrl } from "./home-media";
import type { Locale } from "@/lib/i18n/routing";
import { yesimCountrySlugs } from "./yesim-country-slugs";
// Affiliate links retained from the existing PlanME home.
// WinkME and GiftME URLs match GuideME-App origin/main 9fa8ed0.
export const partnerLinks = {
  flight: "https://aviasales.tpx.lt/cyAmGC5q",
  tour: "https://tiqets.tpx.lt/YsmjlcbA",
  // Same Aviasales hotel link as GuideME-App c2c870db (RestME intro).
  stay: "https://aviasales.tpx.lt/3zE4l2bQ",
  esim: "https://yesim.tpx.lt/oACpSmbo",
  wink: "https://www.winkme.kr/",
  gift: "https://www.giftme.kr/",
  regionalNews: "https://guideme.co.kr/html_file.php?file=normal_area.html&file2=default_area.html&now_category=%EC%A7%80%EC%97%AD%EB%89%B4%EC%8A%A4",
} as const;

// Travelpayouts 대시보드 full link(Planme 프로젝트, partnerLinks.tour와 같은 링크)에서 u만 목적지 검색으로 바꿉니다.
export function tiqetsSearchLink(query: string, locale: Locale) {
  const link = new URL("https://tp.media/r?campaign_id=89&marker=766533&p=2074&trs=576970");
  // Tiqets 영어 검색은 한글 도시 이름(Google Places 한국어 이름)을 찾지 못해 한글이면 한국어 사이트로 엽니다.
  const site = /[가-힣]/.test(query) ? "ko" : locale;
  // Places 이름의 긴 행정구역 접미사(서울특별시 등)는 Tiqets 검색이 0건이라 뗍니다. 시·도는 올랜도·아시시처럼 지명 일부일 수 있어 둡니다.
  const q = query.trim().replace(/^(.+?)(특별자치시|특별자치도|특별시|광역시)$/, "$1");
  link.searchParams.set("u", `https://www.tiqets.com/${site}/search?${new URLSearchParams({ q })}`);
  return link.toString();
}

// tiqetsSearchLink와 같은 Planme full link에서 u만 Tiqets 상품 페이지(한국어·영어 사이트)로 바꿉니다.
function tiqetsProductLink(slug: string, locale: Locale) {
  const link = new URL("https://tp.media/r?campaign_id=89&marker=766533&p=2074&trs=576970");
  link.searchParams.set("u", `https://www.tiqets.com/${locale}/${slug}/`);
  return link.toString();
}

// Travelpayouts 대시보드 Planme 프로젝트에서 만든 Yesim full link(partnerLinks.esim과 같은 campaign_id·p)에서 u만 도착 나라 페이지로 바꿉니다.
// 도착 나라를 판정하지 못했거나(null) Yesim에 없는 나라면 지금 링크를 씁니다.
export function yesimCountryLink(destinationCountryCode: string | null | undefined, locale: Locale) {
  const slug = destinationCountryCode ? yesimCountrySlugs[destinationCountryCode.toUpperCase()] : undefined;
  if (!slug) return partnerLinks.esim;
  const link = new URL("https://tp.media/r?campaign_id=224&marker=766533&p=5998&trs=576970");
  link.searchParams.set("u", `https://yesim.app/${locale === "ko" ? "ko/" : ""}country/${slug}/`);
  return link.toString();
}

// Travelpayouts 대시보드 Planme 프로젝트에서 만든 Aviasales full link(partnerLinks.flight와 같은 campaign_id·p)에서 u만 날짜 없는 노선 검색 폼으로 바꿉니다.
// params는 출발 도시 IATA + 도착 나라 코드 + 어른 1명입니다(https://support.travelpayouts.com/hc/en-us/articles/5711895629714). 출발 도시나 도착 나라를 모르면 지금 링크를 씁니다.
export function aviasalesRouteLink(trip: { originCityCode?: string | null; destinationCountryCode?: string | null }) {
  const destination = trip.destinationCountryCode?.toUpperCase() ?? "";
  if (!/^[A-Z]{3}$/.test(trip.originCityCode ?? "") || !/^[A-Z]{2}$/.test(destination)) return partnerLinks.flight;
  const link = new URL("https://tp.media/r?campaign_id=100&marker=766533&p=4114&trs=576970");
  link.searchParams.set("u", `https://www.aviasales.com/?params=${trip.originCityCode}${destination}1`);
  return link.toString();
}

// Official store listings verified on 2026-09-09.
export const appLinks = {
  ios: "https://apps.apple.com/kr/app/가이드미/id6753272072",
  android: "https://play.google.com/store/apps/details?id=guideme.app.prod",
} as const;

export type ContentCategory = "all" | "magazine" | "deal" | "flight" | "stay" | "tour";

export type HomeArticle = {
  id: string;
  title: string;
  summary: string;
  href: string;
  image?: string | null;
  language?: string;
};

export const categories: { id: ContentCategory; label: string }[] = [
  { id: "all", label: "All" },
  { id: "magazine", label: "Roller’s Dispatch" },
  { id: "deal", label: "DealME" },
  { id: "flight", label: "FlyME" },
  { id: "stay", label: "RestME" },
  { id: "tour", label: "PlayME" },
];

export const picks: {
  id: string;
  category: Exclude<ContentCategory, "all" | "magazine" | "deal">;
  title: string;
  description: string;
  image: string;
  imageAlt: string;
  href: string;
  hrefEn?: string;
  partner: string;
  keywords: string;
}[] = [
  {
    id: "seoul",
    category: "tour",
    title: "서울, 익숙함 너머의 발견",
    description: "도시의 새로운 표정을 만나는 여행",
    image: homeMediaUrl("joinme-1.png"),
    imageAlt: "남산과 서울의 야경",
    // 앱 홈 Top Picks 첫 카드와 같은 Tiqets 「서울역: 아렉스 열차 티켓 + N서울타워: 입장권」 상품(GUI-576).
    href: tiqetsProductLink("seoul-station-arex-train-ticket-n-seoul-tower-entry-ticket-b284783", "ko"),
    hrefEn: tiqetsProductLink("seoul-station-arex-train-ticket-n-seoul-tower-entry-ticket-b284783", "en"),
    partner: "Tiqets",
    keywords: "서울 seoul 한국 korea 국내",
  },
  {
    id: "stay",
    category: "stay",
    title: "머무는 시간도 여행이 되도록",
    description: "RestME와 함께 나에게 맞는 숙소 찾기",
    image: homeMediaUrl("rest-me-popular-hotel-2.png"),
    imageAlt: "나무 천장과 흰 소파가 있는 숙소 거실",
    href: partnerLinks.stay,
    partner: "Aviasales",
    keywords: "호텔 숙박 숙소 restme hotel stay",
  },
  {
    id: "jeju",
    category: "tour",
    title: "제주, 느리게 걷는 하루",
    description: "바람과 바다를 가까이 만나는 시간",
    image: homeMediaUrl("joinme-3.png"),
    imageAlt: "제주의 돌담 너머 푸른 바다",
    href: "https://kkday.tpx.lt/px3EDdk7",
    partner: "KKday",
    keywords: "제주 jeju 한국 korea 국내 바다",
  },
  {
    id: "flight",
    category: "flight",
    title: "다음 여행은 어디로?",
    description: "FlyME에서 여행의 시작이 될 항공권 찾기",
    image: "/brand/planme-search-background.png",
    imageAlt: "여행 경로를 표현한 푸른 배경",
    href: partnerLinks.flight,
    partner: "Aviasales",
    keywords: "비행기 항공 항공권 flyme flight 해외",
  },
  {
    id: "busan",
    category: "tour",
    title: "부산, 바다가 부르는 순간",
    description: "나만의 속도로 즐기는 바다 도시",
    image: homeMediaUrl("joinme-2.png"),
    imageAlt: "부산 여행 풍경",
    href: "https://kkday.tpx.lt/p2tXjcff",
    partner: "KKday",
    keywords: "부산 busan 한국 korea 국내 바다",
  },
  {
    id: "gangneung",
    category: "tour",
    title: "강릉에서 만나는 여유",
    description: "여행에 작은 쉼표를 더해 보세요",
    image: homeMediaUrl("joinme-4.png"),
    imageAlt: "강릉 여행 풍경",
    href: "https://kkday.tpx.lt/BxD9eqEc",
    partner: "KKday",
    keywords: "강릉 gangneung 한국 korea 국내",
  },
];

// Roller's Dispatch photos, in the order of GuideME-App HomeLocalFavoritesSection.
// Photos 1·2·3·4·7·10·11·16 and their links come from the 2026-11 Home_Link sheet; the rest match the app.
// Links 2·3·4·7·10·11·16 were generated in the Travelpayouts Planme project (hrefEn opens the /en/ product page).
export const rollersDispatch: { id: number; title: string; href: string; hrefEn?: string }[] = [
  { id: 1, title: "발리", href: "#app-download" },
  { id: 2, title: "뉴욕", href: "https://tiqets.tpx.lt/uyDWRqkM", hrefEn: "https://tiqets.tpx.lt/QoQjF8aT" },
  { id: 3, title: "야스 마리나 서킷: 가이드 투어", href: "https://tiqets.tpx.lt/SSGt5KWT", hrefEn: "https://tiqets.tpx.lt/d4Ip5Tx1" },
  { id: 4, title: "모로코", href: "https://tiqets.tpx.lt/lJvDEvui", hrefEn: "https://tiqets.tpx.lt/u5BabdNt" },
  { id: 5, title: "시에나", href: "https://tiqets.tpx.lt/Sz3sJnmc" },
  { id: 6, title: "안동", href: "https://kkday.tpx.lt/jdG5u8s7" },
  { id: 7, title: "아이슬란드", href: "https://tiqets.tpx.lt/g9X2a4UM", hrefEn: "https://tiqets.tpx.lt/DENxtrVk" },
  { id: 8, title: "시카고 푸드", href: "https://tiqets.tpx.lt/nXv5pQYq" },
  { id: 9, title: "샌프란시스코 푸드", href: "https://tiqets.tpx.lt/e9IVYCAO" },
  { id: 10, title: "이스탄불", href: "https://tiqets.tpx.lt/vNBuZk3y", hrefEn: "https://tiqets.tpx.lt/fbddK9gd" },
  { id: 11, title: "라고메라: 가이드와 함께하는 테네리페 일일 투어 + 보트 타기 + 점심 식사", href: "https://tiqets.tpx.lt/KajLF12N", hrefEn: "https://tiqets.tpx.lt/lPmpOmWP" },
  { id: 12, title: "벨기에 브뤼셀", href: "https://tiqets.tpx.lt/e3XAWkj4" },
  { id: 13, title: "시카고 시티 패스", href: "https://tiqets.tpx.lt/AUiy854e" },
  { id: 14, title: "피렌체", href: "https://tiqets.tpx.lt/I1ud2lbj" },
  { id: 15, title: "리스본 궁전 1일 투어", href: "https://tiqets.tpx.lt/hpRgc2SR" },
  { id: 16, title: "카르타헤나 성곽도시 도보 투어", href: "https://tiqets.tpx.lt/CQ0R7M5m", hrefEn: "https://tiqets.tpx.lt/gXNaio9r" },
  { id: 17, title: "부산", href: "https://kkday.tpx.lt/vqZpkxwT" },
  { id: 18, title: "경주 야경", href: "https://kkday.tpx.lt/5KTUYdXR" },
  { id: 19, title: "에버랜드", href: "https://kkday.tpx.lt/HUVsxfcu" },
  { id: 20, title: "서울 해방촌", href: "https://planme.kr/" },
];

export const questions = [
  {
    question: "How does PlanME work, and how long does it take to create an itinerary?",
    questionKo: "플랜미는 어떻게 작동하나요? 일정을 짜는 데 얼마나 걸리나요?",
    answer:
      "Enter a departure, destination, travel duration, and transport preference. PlanME then creates a domestic itinerary with places and routes. The time needed can vary by trip and service availability.",
    answerKo: "플랜미는 AI를 활용해 고객님의 취향에 맞는 맞춤형 여행 일정을 단 1분 만에 생성해 드립니다. 여행지, 날짜, 동행인 등 간단한 정보만 입력하면 최적화된 여행 동선을 즉시 확인할 수 있습니다.",
  },
  {
    question: "Can I view my itinerary offline in the GuideME app?",
    questionKo: "생성된 일정을 여행지에서 인터넷 없이 오프라인으로 볼 수 있나요?",
    answer:
      "You can view your itinerary on the web. Automatic sync to the GuideME app and offline access are being prepared.",
    answerKo: "현재 생성한 일정은 웹에서 확인할 수 있습니다. GuideME 앱 자동 동기화와 오프라인 열람은 준비 중입니다.",
  },
  {
    question: "Can I edit the places or order in a generated itinerary?",
    questionKo: "AI가 짜준 일정을 제 마음대로 수정할 수 있나요?",
    answer:
      "Editing places and their order is not available in the current itinerary view. Change the search details and create a new itinerary instead.",
    answerKo: "현재는 생성된 일정의 장소나 방문 순서를 직접 수정하는 기능을 제공하지 않습니다. 다른 일정이 필요하시면 출발지, 목적지, 여행 기간, 이동수단을 변경해 새로운 일정을 생성하실 수 있습니다.",
  },
  {
    question: "How can I save my plan and get the Welcome Coupon Pack?",
    questionKo: "일정을 저장하려면 회원가입을 해야 하나요? 가입 혜택이 있나요?",
    answer:
      "You can explore an itinerary without signing in. Account-based saving and the Welcome Coupon Pack are being prepared.",
    answerKo: "로그인 없이 일정을 살펴볼 수 있습니다. 계정에 일정 저장하기와 웰컴 쿠폰팩은 준비 중입니다.",
  },
];
