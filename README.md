# API Link · GiGA Genie Inside

KT 개발자센터 연동 규격서(Filtering Server, `/developers/v1.0`)와 adp-api / adp-if 소스를 기준으로 만든 기가지니 인사이드 개발자 콘솔입니다.

배포 주소: https://hbyim.github.io/apilinkinside/

## 기능

- 개발용 / 상용 키 발급 (`client_id`, `client_key`, `client_secret`)
- 인사이드 디바이스 등록 / 조회 / 수정 / 삭제
- UUID 발급 수 및 Max Count 조회
- 서비스 카탈로그 CRUD
- 클라이언트-서비스 선택 / 삭제 (단일 · 일괄)
- ActType, Default 서비스, Default ActType (내부관리)
- Timestamp / HMAC-SHA256 Signature 생성

데이터는 브라우저 `localStorage`에 저장됩니다. 실제 KT Filtering Server에 키를 등록하려면 내부망 호스트와 HMAC 비밀키가 필요합니다.

## 로컬 실행

```bash
npm install
npm run dev
```

브라우저에서 http://localhost:5173/apilinkinside/ 를 엽니다.

## 배포

`main` 브랜치에 push하면 GitHub Pages에 자동 배포됩니다.

저장소 Settings → Pages에서 Source를 **GitHub Actions**로 두어야 합니다.

## 실제 KT 서버 연동에 필요한 것

콘솔은 규격과 동일한 로컬 API를 제공합니다. 운영 Filtering Server에 직접 쓰려면 아래가 필요합니다.

1. 개발/상용 Filtering 호스트와 포트 (예: `https://dev.gigagenie.ai:13089`)
2. HMAC 비밀키 (`X-Auth-Signature` 생성용, 포털 설정값)
3. `X-Client-Type: DEV_CENTER`
4. 내부망 또는 VPN (외부에서 `inside-dev.gigagenie.ai` CORS/방화벽이 막힐 수 있음)

브라우저에서 상용 서버를 직접 호출하면 CORS로 인증 테스트가 실패하는 것이 정상입니다. 단말 SDK 또는 내부 서버에서 키를 검증하세요.
