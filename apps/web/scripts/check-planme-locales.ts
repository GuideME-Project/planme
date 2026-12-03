import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { proxy } from "../proxy";
import { isLocale, localeCookieName, localizedPath } from "../lib/i18n/routing";
import { translate, translateError } from "../lib/i18n/messages";
import en from "../lib/i18n/en.json";
import ko from "../lib/i18n/ko.json";

assert.deepEqual(Object.keys(en).sort(), Object.keys(ko).sort());
assert.equal(isLocale("fr"), false);
assert.equal(localizedPath("/ko/itinerary/abc", "en"), "/en/itinerary/abc");
assert.equal(localizedPath("/en", "ko"), "/ko");
assert.equal(translate("ko", "Departure"), "출발지");
assert.equal(translate("en", "목적지를 입력해 주세요."), "Enter your destination.");
assert.equal(translate("en", "1박 2일"), "1 night / 2 days");
assert.equal(translate("en", "2박 3일"), "2 nights / 3 days");
assert.equal(translate("en", "약 1시간 20분 절약"), "About 1 hr 20 min saved");
assert.equal(translate("en", "약 6시간 30분 → 5시간 20분"), "About 6 hr 30 min → 5 hr 20 min");
assert.equal(translate("en", "2일차"), "Day 2");
assert.equal(translate("en", "서울역 출발"), "Depart from 서울역");
assert.equal(translate("en", "경복궁"), "경복궁");
// 영어 일정 제목의 국내 지역명. 사전에 없는 이름은 원문을 그대로 씁니다.
for (const [destination, expected] of [
  ["경상북도 울릉군", "Ulleung-gun, Gyeongsangbuk-do"],
  ["강원특별자치도 고성군", "Goseong-gun, Gangwon-do"],
  ["대한민국 경상남도 고성군", "Goseong-gun, Gyeongsangnam-do"],
  ["전북특별자치도 전주시 완산구", "Wansan-gu, Jeonju-si, Jeonbuk-do"],
  ["용인시 처인구", "Cheoin-gu, Yongin-si"],
  ["대한민국 서울특별시", "Seoul"],
  ["대한민국 광주광역시", "Gwangju"],
  ["대한민국 경기도 광주시", "Gwangju-si, Gyeonggi-do"],
  ["대한민국 광주광역시 동구", "Dong-gu, Gwangju"],
  ["대한민국 전라남도 목포시", "Mokpo-si, Jeollanam-do"],
  ["세종특별자치시", "Sejong-si"],
  ["제주", "Jeju"],
  ["제주도", "Jeju-do"],
  ["경주", "Gyeongju"],
  ["임진각", "임진각"],
  ["경상북도 없는군", "경상북도 없는군"],
  ["없는도 울릉군", "없는도 울릉군"],
  ["대한민국 부산광역시 해운대구 구남로", "대한민국 부산광역시 해운대구 구남로"],
  ["constructor", "constructor"],
]) {
  assert.equal(translate("en", `${destination} 여행 일정`), `Itinerary for ${expected}`);
  assert.equal(translate("ko", `${destination} 여행 일정`), `${destination} 여행 일정`);
}
assert.equal(translate("en", "부산 출발"), "Depart from Busan");
assert.equal(translateError("en", "새로운 제공자 오류"), "We couldn't complete this request. Please try again.");
// orchestrator.ts safeFailureMessage 문구는 영어 화면에서 실패 이유를 그대로 보여 줍니다.
for (const message of [
  "출발지를 확인할 수 없습니다.",
  "목적지를 확인할 수 없습니다.",
  "일정을 만들 수 있는 장소를 충분히 확인하지 못했습니다.",
  "제한 시간 안에 안전한 일정을 완성하지 못했습니다.",
  "안전한 여행 일정을 완성하지 못했습니다.",
]) {
  assert.equal(translateError("en", message), (en as Record<string, string>)[message]);
  assert.doesNotMatch(translateError("en", message), /[가-힣]/);
}

const redirectCases = [
  // Choices saved under the old cookie name no longer apply.
  ["/?q=Seoul", "planme-locale=ko", "/en?q=Seoul"],
  ["/itinerary/abc?ref=gpt", "planme-locale=ko", "/en/itinerary/abc?ref=gpt"],
  ["/?q=Seoul", "", "/en?q=Seoul"],
  ["/?q=Seoul", `${localeCookieName}=en`, "/en?q=Seoul"],
  ["/?q=Seoul", `${localeCookieName}=ko`, "/ko?q=Seoul"],
  ["/", `${localeCookieName}=fr`, "/en"],
  ["/itinerary/abc?ref=gpt", "", "/en/itinerary/abc?ref=gpt"],
  ["/itinerary/abc?ref=gpt", `${localeCookieName}=en`, "/en/itinerary/abc?ref=gpt"],
  ["/itinerary/abc?ref=gpt", `${localeCookieName}=ko`, "/ko/itinerary/abc?ref=gpt"],
  ["/itinerary/abc?ref=gpt", `${localeCookieName}=fr`, "/en/itinerary/abc?ref=gpt"],
];
for (const [path, cookie, expected] of redirectCases) {
  const response = proxy(new NextRequest(`https://www.planme.kr${path}`, { headers: { cookie } }));
  assert.equal(response.status, 307);
  assert.equal(response.headers.get("location"), `https://www.planme.kr${expected}`);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
}
for (const locale of ["ko", "en"]) {
  const otherLocale = locale === "ko" ? "en" : "ko";
  const explicit = proxy(new NextRequest(`https://www.planme.kr/${locale}`, { headers: { cookie: `${localeCookieName}=${otherLocale}`, "x-planme-locale": otherLocale } }));
  assert.equal(explicit.headers.get("x-middleware-request-x-planme-locale"), locale);
  assert.equal(explicit.headers.get("location"), null);
}
console.log("언어 사전·기간·원문 대체·주소 정책 검사 통과");

async function checkHttp(): Promise<void> {
const base: string | undefined = process.env.PLANME_BASE_URL;
if (base) {
  for (const locale of ["ko", "en"]) {
    const response: Response = await fetch(`${base}/${locale}?q=Seoul`, { headers: { cookie: `${localeCookieName}=${locale === "ko" ? "en" : "ko"}` } });
    assert.equal(response.status, 200);
    const html: string = await response.text();
    assert.ok(html.includes(`lang="${locale}"`));
    assert.ok(html.includes(`rel="canonical" href="https://www.planme.kr/${locale}"`));
    const head = html.slice(0, html.indexOf("</head>")).toLowerCase();
    for (const [language, path] of [["ko", "ko"], ["en", "en"], ["x-default", "en"]]) {
      assert.ok(head.includes(`rel="alternate" hreflang="${language}" href="https://www.planme.kr/${path}"`));
    }
    assert.ok(html.includes(`content="${locale === "ko" ? "ko_KR" : "en_US"}"`));
    assert.ok(html.includes(`aria-label="${locale === "ko" ? "여행 일정 검색" : "Search for an itinerary"}"`));
    const image: Response = await fetch(`${base}/og?locale=${locale}`);
    assert.equal(image.status, 200);
    assert.match(image.headers.get("content-type") ?? "", /image\/png/);
    const png: Buffer = Buffer.from(await image.arrayBuffer());
    assert.equal(png.readUInt32BE(16), 1200);
    assert.equal(png.readUInt32BE(20), 630);
  }
  for (const [path, cookie, expected] of redirectCases) {
    const response: Response = await fetch(`${base}${path}`, { redirect: "manual", headers: { cookie, "Accept-Language": "ko-KR,ko;q=0.9" } });
    assert.equal(response.status, 307);
    assert.equal(new URL(response.headers.get("location")!, base).href, `${base}${expected}`);
    assert.equal(response.headers.get("cache-control"), "private, no-store");
  }
  assert.equal((await fetch(`${base}/fr`)).status, 404);
  const defaultImage: Buffer = Buffer.from(await (await fetch(`${base}/og`)).arrayBuffer());
  const englishImage: Buffer = Buffer.from(await (await fetch(`${base}/og?locale=en`)).arrayBuffer());
  assert.deepEqual(defaultImage, englishImage);
  assert.equal((await fetch(`${base}/api/gpt/openapi`)).status, 200);
  console.log("한·영 HTTP 응답·메타데이터·공유 이미지·기존 링크 검사 통과");
}

}
void checkHttp();
