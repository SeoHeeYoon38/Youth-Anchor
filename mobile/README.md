# HAVEN 안드로이드 앱

안드로이드 앱은 빌드 시점의 HAVEN 화면과 그림을 설치 파일에 담습니다. 쉼터 현황과 채팅은 기존 운영 서버를 사용합니다. 웹 배포는 저장소 루트의 `npm run build`로 계속 진행합니다.

## 설치 파일 만들기

Node.js 22.12 이상, JDK 21, Android SDK 36이 필요합니다. 저장소 루트에서 아래 순서로 실행하세요. 카카오 지도에는 웹과 동일한 `VITE_KAKAO_MAP_APP_KEY`를 사용하며, 앱에서 쓰는 웹 출처는 `https://localhost`입니다.

```powershell
npm ci
npm --prefix mobile ci
npm --prefix mobile run sync
cd mobile/android
.\gradlew.bat :app:assembleDebug :app:bundleRelease
```

macOS와 Linux에서는 마지막 줄에서 `bash gradlew :app:assembleDebug :app:bundleRelease`를 사용하세요.

- 설치 테스트용 APK는 `app/build/outputs/apk/debug/app-debug.apk`에 생성됩니다.
- 출시용 번들은 `app/build/outputs/bundle/release/app-release.aab`에 생성됩니다. 위 명령으로 만든 번들은 서명 전 파일입니다.
- 원스토어에 제출할 때는 동기화한 뒤 Android Studio에서 `mobile/android`를 열고 **Generate Signed Bundle / APK**로 배포용 키를 선택하세요. 키와 비밀번호는 따로 보관하세요.

화면을 수정한 뒤에는 다시 동기화하고 앱을 빌드합니다. 원스토어 업데이트 시에는 `app/build.gradle`의 `versionCode`를 올리고 같은 앱 식별자와 서명 체계를 사용하세요. 서버가 제공하는 쉼터 현황과 공지 변경은 앱의 다음 조회에 반영됩니다. 앱 내 공지 목록을 제공하며 휴대폰 푸시 알림은 별도 연동이 필요합니다.
