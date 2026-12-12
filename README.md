# 🤠 Bang! Assistant — 대인원(8인+) 뱅 역할 도우미

8명 이상 대인원 **뱅(Bang!)** 보드게임 모임을 위한 **Android/iOS 모바일 앱(React Native Expo) + 단톡방 1링크 실시간 방 서버 + 게스트 웹 앱** 패키지입니다.

## 지원 모드 (3가지 하이브리드)

1. **🚀 단톡방 1링크 실시간 방 (최고 추천)**
   - 방장 앱에서 방을 만들고 모임 단톡방에 초대 링크 **딱 1개**만 공유
   - 참가자 전원은 앱 설치 없이 링크를 눌러 닉네임만 입력 → 방장이 `[동시 분배]` 누르면 각자 폰 화면으로 본인 역할만 도착
   - 방장도 앱 안에서 본인 역할만 `꾹 눌러 확인`하며 스포일러 없이 함께 플레이
   - 보안관 공개 · 게임 종료 전체 역할 공개 · 다음 판 복귀까지 전원 폰에 실시간 동기화
2. **🤝 폰 1대 돌려보기 (완전 오프라인)**
   - 인터넷이 없는 MT/지하 공간에서 꾹 눌러 확인(`Hold-to-Reveal`) + 이모지 PIN 재확인
3. **📱 개인별 암호화 QR 스캔 (무서버)**
   - 실시간 서버 없이도 URL 암호화 QR로 각자 폰 브라우저에서 역할 확인 (`web-peek/`)

---

## 프로젝트 구조

```text
c:\PP\bangAsist\
├── App.tsx                  # Expo React Native 모바일 앱
├── src/
│   ├── screens/
│   │   ├── RealtimeRoomScreen.tsx  # 단톡방 1링크 실시간 방 호스트 화면
│   │   ├── HomeScreen.tsx / SetupScreen.tsx / ...
│   └── core/                # 4~16인 역할 프리셋, 암호화 코덱, 오프라인 SVG QR
├── realtime-server/         # Node.js WebSocket 실시간 방 서버 + 게스트 모바일 웹 UI
│   ├── server.js            # 방 상태·CSPRNG 셔플·개별 역할 전송(타인 역할 원천 차단)
│   ├── public/              # 단톡방 링크 클릭 시 열리는 참가자용 모바일 웹 화면
│   ├── render.yaml          # Render.com 무료 배포 설정
│   └── Dockerfile           # Fly.io / Railway 등 배포용
└── web-peek/                # 무서버 개인 QR 수신용 정적 웹 페이지
```

---

## 실시간 방 서버 실행 및 무료 배포

### 1) 같은 Wi-Fi에서 바로 테스트 (로컬 PC)
```powershell
cd c:\PP\bangAsist\realtime-server
npm.cmd install
node server.js
```
앱의 **🚀 단톡방 1링크 실시간 방**에서 서버 주소(`http://<내PC_IP>:3000`)로 방을 만들면 같은 Wi-Fi의 폰들에서 바로 입장할 수 있습니다.
*(Windows 방화벽에서 Node.js 3000번 포트 허용이 필요할 수 있습니다.)*

### 2) 외부 5G 모임에서도 쓰기 (Render 무료 24시간 배포)
1. 이 프로젝트를 GitHub에 올린 뒤 [Render.com](https://render.com) → **New + → Web Service** (또는 Blueprint)에서 `realtime-server` 폴더 선택
2. 발급된 `https://xxxx.onrender.com` 주소를 앱의 **실시간 서버 주소** 칸에 한 번만 입력해 두면, 전국 어디서나 5G/Wi-Fi 상관없이 단톡방에 링크 1개만 올려 바로 플레이할 수 있습니다!
