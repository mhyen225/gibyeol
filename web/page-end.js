// 페이지 끝에서는 사파리가 도구 막대 뒤를 html 배경색으로 채움.
// 끝에 가까워지면 그 색을 바닥글과 같은 진녹색으로 바꿔 화면 맨 아래까지 이어지게 함
const root = document.documentElement;
const update = () => root.classList.toggle("at-end", scrollY > 150 && scrollY + innerHeight > root.scrollHeight - 900);
addEventListener("scroll", update, { passive: true }); addEventListener("resize", update); update();
