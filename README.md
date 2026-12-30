# 🔐 Fingerprint Detector

> 브라우저 및 IP 핑거프린트를 수집하고 분석하는 웹 애플리케이션

[![Next.js](https://img.shields.io/badge/Next.js-16.0-black?logo=next.js)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue?logo=typescript)](https://www.typescriptlang.org/)
[![License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

## 📋 목차

- [주요 기능](#-주요-기능)
- [데모](#-데모)
- [시작하기](#-시작하기)
- [CLI 사용법](#-cli-사용법)
- [프로젝트 구조](#-프로젝트-구조)
- [환경 변수](#-환경-변수)
- [API 엔드포인트](#-api-엔드포인트)
- [로그 시스템](#-로그-시스템)
- [기술 스택](#%EF%B8%8F-기술-스택)
- [라이선스](#-라이선스)

---

## ✨ 주요 기능

### 🖥️ 브라우저 핑거프린트

| 기능              | 설명                                     |
| ----------------- | ---------------------------------------- |
| Canvas 핑거프린트 | 3종 테스트 이미지로 렌더링 차이 분석     |
| WebGL 핑거프린트  | GPU 정보 및 그래픽 렌더링 특성 추출      |
| Audio 핑거프린트  | 오디오 처리 특성 분석                    |
| 하드웨어 정보     | CPU 코어, 메모리, GPU, 터치스크린 정보   |
| 화면 정보         | 해상도, 색상 깊이, 픽셀 비율(HiDPI)      |
| 폰트 감지         | 설치된 시스템 폰트 탐지                  |
| 권한 상태         | 카메라, 마이크, 위치 등                  |
| 위변조·자동화 점검 | 값끼리 맞는지 21가지로 확인하고 근거를 표시 |
| 식별 신호         | 식별에 쓰이는 14가지 값을 읽을 수 있는지 |
| SHA-256 해시      | 잘 바뀌지 않는 값 12가지를 묶은 해시     |

#### Canvas 테스트 이미지

3종류의 Canvas 테스트로 브라우저별 렌더링 차이를 분석합니다:

| 테스트 | 이름                | 분석 대상                              |
| ------ | ------------------- | -------------------------------------- |
| 1      | 텍스트 & 도형       | 폰트 렌더링, 안티앨리어싱, 베지어 곡선 |
| 2      | 이모지 & 유니코드   | 이모지 렌더링, 다국어 폰트 지원        |
| 3      | 그라데이션 & 투명도 | 색상 블렌딩, 알파 채널 처리            |

### 🌐 IP 분석 (Multi-Source)

두 개의 API를 **병렬 호출**하여 정확도와 안정성 향상:

| API           | 용도                | 특징                         |
| ------------- | ------------------- | ---------------------------- |
| ProxyCheck.io | VPN/Proxy 탐지 특화 | 위험도 점수, VPN 운영자 정보 |
| ip-api.com    | 위치 정보 특화      | 무료, 빠른 응답              |

**탐지 항목:**

- 🛡️ VPN, Proxy, Tor, Relay 감지
- 🏢 Hosting, Bot, 공격 이력 탐지
- 📍 위치 정보 (국가, 지역, 도시, 좌표)
- 🌐 ISP/ASN 네트워크 정보
- ⚠️ 종합 위험도 점수 (0-100)

**예약된 IP 검증:**

웹과 CLI 모두 사설 IP, 루프백, CGNAT, 멀티캐스트 등 RFC 예약 IP 조회 시 적절한 오류 메시지 반환

### 🗺️ 지도 시각화

- Leaflet + OpenStreetMap 기반
- IP 위치 마커 표시
- 반응형 디자인 지원

### 📄 화면 구성

| 경로                   | 내용                                                             |
| ---------------------- | ---------------------------------------------------------------- |
| `/fingerprint`         | 요약: 판정, 살펴볼 값, 브라우저와 IP 정보, 신호별 무늬           |
| `/fingerprint/checks`  | 점검: 21개 항목의 측정값, 기준, 판정                             |
| `/fingerprint/signals` | 원시 데이터: 15개 분류 전체, 검색, 복사, JSON 내려받기           |
| `/ip`, `/ip/:ip`       | IP 조회: 위치 지도, 위험 점수, 두 API의 답 비교                  |

지문 무늬는 해시로 그린 그림입니다. 같은 값이면 같은 무늬가 나오며, 실제 지문과는 관계가 없습니다. 화면은 시스템 설정에 따라 밝거나 어둡게 나오고 오른쪽 위 버튼으로 바꿀 수 있습니다.

---

## 🎯 데모

**라이브 데모:** [https://ip.zer0.kr](https://ip.zer0.kr)

### 웹 인터페이스

브라우저로 접속하면 핑거프린트 요약이 표시됩니다.

### CLI (ipinfo.io 스타일)

```bash
# 내 IP 정보 조회
curl -L ip.zer0.kr

# 특정 IP 조회
curl -L ip.zer0.kr/8.8.8.8
```

**응답 예시:**

```json
{
  "ip": "58.XXX.226.XXX",
  "city": "Seoul",
  "country": "South Korea",
  "isp": "SK Broadband Co Ltd",
  "security": {
    "risk_score": 0,
    "vpn": false,
    "proxy": false,
    "tor": false
  }
}
```

---

## 🚀 시작하기

### 요구사항

- Node.js 20.9+
- npm, yarn, 또는 pnpm

### 설치

```bash
# 저장소 클론
git clone https://github.com/JJ-IM/fingerprint-detector.git
cd fingerprint-detector

# 의존성 설치
npm install

# 환경변수 설정
cp .env.example .env
# .env 파일에서 PROXYCHECK_API_KEY 설정

# 개발 서버 시작
npm run dev
```

### 빌드 & 배포

```bash
# 프로덕션 빌드
npm run build

# 프로덕션 실행
npm start
```

---

## 📟 CLI 사용법 (직접 구축시)

### 내 IP 조회

```bash
curl http://localhost:3000
# 또는
curl http://localhost:3000/api/cli
```

### 특정 IP 조회

```bash
curl http://localhost:3000/8.8.8.8
# 또는
curl http://localhost:3000/api/cli/8.8.8.8
```

### 응답 필드

| 필드                        | 설명                  |
| --------------------------- | --------------------- |
| `ip`                        | IP 주소               |
| `city`, `region`, `country` | 위치 정보             |
| `isp`, `org`, `asn`         | 네트워크 정보         |
| `security.risk_score`       | 위험도 점수 (0-100)   |
| `security.vpn/proxy/tor`    | 익명화 도구 사용 여부 |
| `_meta.sources`             | 사용된 API 상태       |
| `_meta.source_conflicts`    | 두 API의 답이 다른 항목 |

`null`은 확인하지 못했다는 뜻이며 `false`(아님)와 다릅니다. 위험도와 VPN·프록시 판정은 ProxyCheck.io의 답을 따르고, 조회에 실패하면 `null`입니다.

---

## 📁 프로젝트 구조

```text
src/
├── app/
│   ├── api/
│   │   ├── cli/                  # CLI API
│   │   │   ├── route.ts          # GET / (내 IP)
│   │   │   └── [ip]/route.ts     # GET /:ip (특정 IP)
│   │   ├── ip/analyze/           # 웹용 IP 분석 API
│   │   ├── [ip]/route.ts         # 단축 경로 /:ip
│   │   └── route.ts              # 루트 API
│   ├── (site)/                   # 머리글·바닥글을 공유하는 화면
│   │   ├── fingerprint/          # 요약, checks/, signals/
│   │   └── ip/                   # 내 IP, [address]/ 다른 IP
│   └── page.tsx                  # 메인 (리다이렉트)
│
├── components/
│   ├── *-view.tsx                # 화면별 본문 (요약, 점검, 원시 데이터, IP)
│   ├── check-list.tsx            # 측정값·기준·판정 표
│   ├── signal-card.tsx           # 신호별 무늬 표
│   ├── ridge-print.tsx           # 지문 무늬
│   ├── ip-map.tsx                # 지도
│   └── ui/                       # shadcn/ui
│
├── lib/
│   ├── fingerprint.ts            # 핑거프린트 수집 (Canvas 3종 테스트)
│   ├── fingerprint-enhanced.ts   # 수집·FingerprintJS·점검을 묶는 진입점
│   ├── probes.ts                 # 점검용 추가 측정
│   ├── checks.ts                 # 위변조·자동화 점검 규칙
│   ├── exposure.ts               # 식별 신호 목록
│   ├── results-store.ts          # 화면을 옮겨도 유지되는 수집·조회 결과
│   ├── ridge-print.ts            # 해시로 지문 무늬 그리기
│   ├── ip-address.ts             # IP 형식·예약 대역 검사
│   ├── client-ip.ts              # 방문자 IP 판별
│   ├── ip-merge.ts               # 두 API 결과 병합
│   ├── ip-analyzer.ts            # ProxyCheck.io
│   ├── ip-api-analyzer.ts        # ip-api.com
│   ├── multi-source-analyzer.ts  # 통합 분석기
│   ├── ip-logger.ts              # IP 조회 로깅
│   ├── debug-logger.ts           # 디버그 로깅
│   └── ip-types.ts               # 타입 정의
│
├── instrumentation.ts            # 서버 시작 시 API 상태 체크
└── proxy.ts                      # curl/브라우저 라우팅
```

---

## 🔧 환경 변수

`.env.example`을 `.env`로 복사 후 설정:

| 변수명               | 필수 | 기본값       | 설명                                                                               |
| -------------------- | ---- | ------------ | ---------------------------------------------------------------------------------- |
| `PROXYCHECK_API_KEY` | 권장 | -            | [ProxyCheck.io](https://proxycheck.io) API 키. 없으면 하루 조회 한도가 작음         |
| `TZ`                 | ❌   | `Asia/Seoul` | 로그 타임존 ([목록](https://en.wikipedia.org/wiki/List_of_tz_database_time_zones)) |
| `TRUST_CF_CONNECTING_IP` | 배포 시 하나 | - | `true`면 `CF-Connecting-IP`를 방문자 IP로 사용. [방문자 IP](#방문자-ip) 참고 |
| `CF_ORIGIN_SECRET` | 배포 시 하나 | - | `X-Origin-Secret` 헤더가 이 값과 같을 때만 `CF-Connecting-IP`를 사용 |

```env
PROXYCHECK_API_KEY=your-api-key-here
TZ=Asia/Seoul
```

### 방문자 IP

접속한 사람의 IP는 Cloudflare가 붙이는 `CF-Connecting-IP`에서만 읽습니다. `X-Forwarded-For`와 `X-Real-IP`는 누구나 지어낼 수 있어 쓰지 않습니다. `CF-Connecting-IP`도 서버에 바로 접속하면 지어낼 수 있으므로, 배포 구성에 맞춰 **둘 중 하나**를 설정해야 합니다.

| 배포 구성                                                                                      | 설정                           |
| ---------------------------------------------------------------------------------------------- | ------------------------------ |
| 앱을 Cloudflare Workers에서 실행                                                               | `TRUST_CF_CONNECTING_IP=true`  |
| 개인 서버이고, 내 Cloudflare 영역을 거친 요청만 받음 (Tunnel, 또는 전용 인증서로 mTLS)         | `TRUST_CF_CONNECTING_IP=true`  |
| 개인 서버이고, Cloudflare를 거치지 않고도 접속할 수 있음                                       | `CF_ORIGIN_SECRET=<긴 난수>`   |

- 설정하지 않으면 방문자 IP를 "확인할 수 없음"으로 응답합니다. 서버 IP로 대신하지 않습니다. `/8.8.8.8`처럼 IP를 지정한 조회는 설정과 관계없이 됩니다.
- `CF_ORIGIN_SECRET`을 쓰면 Cloudflare가 모든 요청에 같은 값을 `X-Origin-Secret` 헤더로 붙여야 합니다. Transform Rule이나 앞단 Worker에서 추가하고, 값이 새지 않도록 Cloudflare와 서버 사이는 HTTPS로 연결하세요. 헤더가 없거나 다르면 그 요청의 방문자 IP를 믿지 않습니다.
- Cloudflare IP 대역만 허용하는 방화벽으로는 부족합니다. 그 대역은 모든 Cloudflare 고객이 함께 쓰기 때문입니다.
- DNS 레코드가 "DNS 전용"(회색 구름)이면 요청이 Cloudflare를 거치지 않아 `CF-Connecting-IP`가 오지 않습니다.
- 개인 서버 앞에 Worker를 둘 때는 같은 영역의 프록시된 호스트로 요청해야 합니다. 다른 영역으로 요청하면 방문자 IP 대신 고정 주소(`2a06:98c0:3600::103`)가 오며, 이 값은 버립니다. 프록시되지 않은 서버로 바로 요청한다면 Worker가 방문자의 `CF-Connecting-IP`를 직접 넘겨야 합니다.
- `npm run dev`를 실행한 컴퓨터에서 접속하면 그 컴퓨터의 공인 IP를 보여주고, 그 사실을 화면과 `_meta.note`에 표시합니다.

참고: [CF-Connecting-IP](https://developers.cloudflare.com/fundamentals/reference/http-headers/#cf-connecting-ip), [방문자 IP 헤더를 믿기 위한 조건](https://developers.cloudflare.com/fundamentals/reference/http-headers/#trust-visitor-ip-headers)

---

## 📡 API 엔드포인트

### 브라우저 접속

| 경로               | 설명                        |
| ------------------ | --------------------------- |
| `GET /`            | `/fingerprint`로 리다이렉트 |
| `GET /fingerprint` | 핑거프린트 요약             |
| `GET /:ip`         | `/ip/:ip`로 리다이렉트      |

### CLI 접속 (curl/wget)

| 경로               | 설명                  |
| ------------------ | --------------------- |
| `GET /`            | 요청자 IP 정보 (JSON) |
| `GET /:ip`         | 특정 IP 정보 조회     |
| `GET /api/cli`     | 요청자 IP 정보        |
| `GET /api/cli/:ip` | 특정 IP 정보 조회     |

### 내부 API

| 경로                         | 설명         |
| ---------------------------- | ------------ |
| `GET /api/ip/analyze`        | 웹용 IP 분석 |
| `GET /api/ip/analyze?ip=:ip` | 특정 IP 분석 |

---

## 📊 로그 시스템

### 터미널 출력

서버 시작 시 API 상태 확인:

```text
╔═══════════════════════════════════════════════════════════╗
║           🔍 Fingerprint Detector - API Status            ║
╠═══════════════════════════════════════════════════════════╣
║  ProxyCheck.io : ✅ 정상 (301ms)                           ║
║  IP-API.com    : ✅ 정상 (339ms)                           ║
╚═══════════════════════════════════════════════════════════╝
```

요청별 로그 (ISO 8601 타임스탬프):

```text
[2025-12-13T17:40:47] [Finger] VISIT : 58.XXX.226.XXX - P : 1 / I : 1
[2025-12-13T17:41:00] [CURL] SELF : 58.XXX.226.XXX - P : 1 / I : 1
[2025-12-13T17:41:15] [CURL] OTHER : 203.237.xx.xx -> 8.8.8.8 - P : 1 / I : 1
```

| 태그             | 설명                    |
| ---------------- | ----------------------- |
| `[Finger] VISIT` | 웹 페이지 방문          |
| `[CURL] SELF`    | CLI로 자기 IP 조회      |
| `[CURL] OTHER`   | CLI로 다른 IP 조회      |
| `P : 1/0`        | ProxyCheck.io 성공/실패 |
| `I : 1/0`        | ip-api.com 성공/실패    |

### 로그 파일

```text
logs/
├── ip-queries.log    # IP 조회 기록 (JSON)
├── debug.log         # 디버그 로그 (250MB 제한)
└── debug.log.old     # 백업 (자동 로테이션)
```

---

## 🛠️ 기술 스택

| 분류            | 기술                                    |
| --------------- | --------------------------------------- |
| **Framework**   | Next.js 16.0.10 (App Router, Turbopack) |
| **Language**    | TypeScript 5                            |
| **Styling**     | Tailwind CSS 4                          |
| **UI**          | shadcn/ui, lucide-react                 |
| **Map**         | Leaflet, OpenStreetMap                  |
| **IP Analysis** | ProxyCheck.io, ip-api.com               |
| **Fingerprint** | FingerprintJS + 자체 점검 규칙     |

---

## 🔬 핑거프린트 분석 상세

### 식별 신호

14가지 값을 "잘 구분됨 / 조합하면 구분됨 / 거의 같음"으로 묶어 보여줍니다. 묶음은 일반적인 판단입니다. 방문자 통계가 없으므로 고유성 %나 엔트로피 점수는 계산하지 않습니다.

### 위변조·자동화 점검

각 점검은 측정값과 기준을 함께 보여주고 네 가지로 판정합니다.

| 판정      | 뜻                                              |
| --------- | ----------------------------------------------- |
| 정상      | 기준에 맞음                                     |
| 이상      | 일반 브라우저에서는 나오지 않는 값              |
| 참고      | 정상 환경에서도 나올 수 있지만 알아둘 만한 값   |
| 확인 불가 | 이 브라우저에서는 측정할 수 없음                |

- **자동화 흔적**: webdriver, 헤드리스 표기, 자동화 도구의 전역 변수
- **값끼리 맞는지**: User-Agent와 platform·Client Hints, 페이지와 워커, 시간대 이름과 시차, 브라우저 시간대와 IP 위치 등
- **값을 바꾼 흔적**: 바꿔치기된 내장 함수, Canvas 노이즈, 시계 정밀도
- **실행 환경**: 소프트웨어 렌더러, 프라이버시 강화 브라우저

---

## 📝 라이선스

MIT License - 자유롭게 사용, 수정, 배포 가능

---

## 👤 Contact

- **Email:** [admin@colio.net](mailto:admin@colio.net)
- **GitHub:** [JJ-IM/fingerprint-detector](https://github.com/JJ-IM/fingerprint-detector)

---

## ⚠️ Disclaimer

> 이 프로젝트는 **Vibe Coding** (바이브 코딩)으로 제작되었습니다.
> AI 어시스턴트와 함께 빠르게 개발하는 방식으로 만들어져, 예상치 못한 버그나 미흡한 부분이 있을 수 있습니다.
> 문제 발견 시 Issue나 PR을 환영합니다! 🙏
