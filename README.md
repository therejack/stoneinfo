# 스톤인포

환수강림 LIGHT 비공식 팬 도구. 매일 새벽 5시 17분(한국 시간)에 GitHub가 공식 사이트의 페트·랭킹·퀘스트 목록을 읽어 사이트를 갱신합니다.

## 설치 (한 번만)
1. github.com 에서 New repository → 이름 `stoneinfo`, **Public** → Create repository
2. `uploading an existing file` 을 누르고 이 폴더 **안의 내용물**을 모두 끌어다 놓은 뒤 Commit changes
3. 저장소에 `.github` 폴더가 보이는지 확인. 없으면(맥은 숨김 폴더) Add file → Create new file 에서 이름을 `.github/workflows/update.yml` 로 적고, 압축에 든 `update.yml 내용.txt` 를 붙여넣어 저장
4. Settings → Pages → Source 를 **GitHub Actions** 로 선택
5. Actions → `스톤인포 매일 갱신` → Run workflow

10분쯤 뒤 초록색 체크가 뜨면 `https://내아이디.github.io/stoneinfo/` 에서 열립니다.
설정 전에 실행된 첫 작업은 빨간색으로 실패할 수 있으며 무시해도 됩니다.

## 참고
- 공식 사이트(hwansoo.top)가 열리지 않으면 백업 사이트(hwansoo.com)에서 이어서 수집합니다.
- 수집에 실패하거나 결과가 이상하면 이전 데이터를 그대로 유지합니다.
- 시간 변경: `.github/workflows/update.yml` 의 cron (UTC 기준, 한국 시간 − 9시간)
- 레이드 상세·탑승 정보·경험치 표(`site/guide.json`)는 자동 갱신되지 않습니다.
