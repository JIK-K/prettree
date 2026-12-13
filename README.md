# prettree

`tree` 명령 출력을 붙여넣으면 프로젝트 구조를 공유하기 좋은 그림으로 만들어 주는 단일 페이지입니다.

## 기능

- `tree`, `tree -h`, `tree --charset ascii` 출력과 Windows `tree /F`, `tree /F /A` 출력을 그대로 읽습니다. 들여쓰기만 한 목록이나 `- ` 글머리표 목록도 됩니다.
- 줄 끝에 `# 설명`(또는 `// 설명`)을 달면 오른쪽에 주석으로 한 열에 맞춰 보여 줍니다.
- 전체 출력을 붙여넣어도 `node_modules`, `.git` 같은 폴더는 제외 목록으로 빼고, 깊이를 제한할 수 있습니다.
- 확장자별 아이콘, 연결선, 창 테두리, 배경, 테마 4종을 고를 수 있습니다.
- 폴더를 누르면 접고 펼 수 있고, 접은 상태 그대로 내보냅니다.
- 내보내기: 이미지 복사, PNG(2배 해상도), SVG, 정리된 tree 텍스트, 공유 링크(입력과 옵션이 URL에 담김)

## tree 출력 뽑기

```sh
# macOS / Linux
tree -h -L 3 -I 'node_modules|.git|dist' | pbcopy

# Windows (cmd, PowerShell)
tree /F /A | clip
```

## 실행

빌드 과정 없이 정적 파일만 씁니다. `index.html`을 더블클릭해서 브라우저로 열면 바로 동작합니다.

GitHub Pages에 올릴 때는 저장소 설정에서 Pages 소스를 `main` 브랜치 루트로 지정하면 됩니다.
