// @magic-start:sample
/**
 * Sample answers for the board API (`/prd2qa/*`) in the shapes the NestJS
 * module returns, used only in local development when no API is configured
 * (see server-api.ts). One in-memory store per server process; a restart
 * starts over. Any email signs in with code 000000; an address with "dev"
 * or "client" in it gets that role, anything else is an admin. The seeded
 * board has an admin, so the host admin start is not offered.
 */
import { parseIssueLink } from "@/features/prd2qa/lib/issue-link";
import {
  ALL_MENTION,
  MAX_MENTIONS,
  splitMentions,
} from "@/features/prd2qa/lib/mentions";
import { isOpenPost, RESOLUTIONS } from "@/features/prd2qa/lib/permissions";
import type {
  Attachment,
  IssueLink,
  MentionablePerson,
  MentionTarget,
  PostComment,
  PostDetail,
  PostDevice,
  PostEvent,
  PostResolution,
  PostStatus,
  PostType,
  Prd2qaActor,
  Prd2qaNotification,
  Prd2qaPerson,
  Prd2qaRole,
  ScreenStatusChange,
  StoryOrderItem,
  StoryRecord,
  TcCheck,
} from "@/features/prd2qa/types/api";
import type { ScreenStatus } from "@/features/prd2qa/types/content";

const MOCK_CODE = "000000";
const ROUTES = [
  "/auth/code",
  "/auth/verify",
  "/bootstrap",
  "/bootstrap/status",
  "/me",
  "/people",
  "/people/mentionable",
  "/people/:",
  "/people/:/login-code",
  "/screens/status",
  "/screens/:/status",
  "/screens/:/history",
  "/tc-checks",
  "/tc-checks/:",
  "/posts",
  "/posts/:",
  "/posts/:/comments",
  "/posts/:/comments/:",
  "/attachments",
  "/attachments/upload-token",
  "/stories",
  "/stories/order",
  "/stories/:",
  "/notifications",
  "/notifications/unread-count",
  "/notifications/read",
];

type StoredNotification = {
  id: string;
  personId: string;
  postCode: string;
  commentId: string | null;
  actor: Prd2qaActor;
  snippet: string;
  all: boolean;
  createdAt: string;
  readAt: string | null;
};

type Store = {
  people: Prd2qaPerson[];
  history: Record<string, ScreenStatusChange[]>;
  checks: (TcCheck & { screenId: string })[];
  posts: PostDetail[];
  uploads: Map<string, Attachment>;
  nextPostNo: number;
  stories: StoryRecord[];
  nextStoryId: number;
  notifications: StoredNotification[];
  nextNotificationId: number;
};

const at = (day: number, hour: number, minute: number) =>
  new Date(Date.UTC(2026, 9, day, hour - 9, minute)).toISOString();

function person(
  id: string,
  email: string,
  name: string,
  role: Prd2qaRole,
  lastLoginAt: string | null,
): Prd2qaPerson {
  return {
    id,
    email,
    name,
    role,
    active: true,
    lastLoginAt,
    createdAt: at(24, 9, 0),
    pendingCode: null,
  };
}

type SeedPost = Pick<
  PostDetail,
  "type" | "title" | "body" | "status" | "createdAt" | "timeline"
> &
  Partial<
    Pick<
      PostDetail,
      | "mentions"
      | "screenId"
      | "links"
      | "issues"
      | "resolution"
      | "attachments"
      | "device"
      | "steps"
      | "expected"
      | "actual"
    >
  > & { author: string; assignee?: string };

function seedStore(): Store {
  const people = [
    person("1", "pm@example.com", "PM", "admin", at(25, 9, 0)),
    person("2", "dev-a@example.com", "개발자A", "dev", at(24, 16, 0)),
    person("3", "dev-b@example.com", "개발자B", "dev", at(24, 11, 0)),
    person("4", "client-a@example.com", "검수자A", "client", at(25, 10, 0)),
    person("5", "client-b@example.com", "검수자B", "client", null),
  ];
  people[4].pendingCode = { expiresAt: at(25, 23, 0), mailStatus: "failed" };
  const ref = (id: string): Prd2qaActor => {
    const found = people.find((p) => p.id === id) ?? people[0];
    return { id: found.id, name: found.name };
  };
  const issue = (n: number) =>
    parseIssueLink(
      `https://github.com/example/my-app/issues/${n}`,
    ) as IssueLink;
  const event = (
    kind: string,
    by: string,
    when: string,
    data: Record<string, unknown> | null = null,
  ): PostEvent => ({ kind: "event", event: kind, data, by: ref(by), at: when });
  const comment = (
    id: string,
    text: string,
    by: string,
    when: string,
    linked: IssueLink | null = null,
    mentions: MentionTarget[] = [],
  ): PostComment => ({
    kind: "comment",
    id,
    text,
    issue: linked,
    attachments: [],
    author: ref(by),
    at: when,
    mentions,
  });
  const post = (no: number, fields: SeedPost): PostDetail => ({
    screenId: null,
    device: null,
    steps: null,
    expected: null,
    actual: null,
    links: [],
    issues: [],
    resolution: null,
    attachments: [],
    mentions: [],
    editedAt: null,
    ...fields,
    code: `PS-${no}`,
    author: ref(fields.author),
    assignee: fields.assignee ? ref(fields.assignee) : null,
    updatedAt: fields.createdAt,
    commentCount: fields.timeline.filter((t) => t.kind === "comment").length,
  });
  const check = (
    screenId: string,
    tcId: string,
    role: TcCheck["role"],
    result: TcCheck["result"],
    by: string,
    when: string,
    postCode: string | null = null,
  ) => ({ screenId, tcId, role, result, by: ref(by), at: when, postCode });

  return {
    people,
    history: {
      home: [{ from: "built", to: "review", by: ref("1"), at: at(25, 9, 0) }],
      "product-list": [
        { from: "built", to: "review", by: ref("1"), at: at(25, 9, 0) },
      ],
    },
    checks: [
      check("home", "TC-1.1-E1", "dev", "pass", "2", at(24, 16, 20)),
      check("home", "TC-1.1-E2", "dev", "pass", "3", at(24, 11, 5)),
      check("cart", "TC-1.3-E1", "dev", "pass", "3", at(24, 11, 7)),
      check("cart", "TC-1.3-E2", "dev", "pass", "2", at(24, 16, 31)),
      check(
        "home",
        "TC-1.1-E1",
        "client",
        "fail",
        "4",
        at(25, 10, 31),
        "PS-12",
      ),
      check("home", "TC-1.1-E2", "client", "pass", "4", at(25, 10, 12)),
      check("product-list", "TC-1.2-E1", "dev", "pass", "2", at(24, 15, 2)),
      check(
        "product-list",
        "TC-1.2-E1",
        "client",
        "pass",
        "4",
        at(25, 11, 20),
      ),
    ],
    posts: [
      post(15, {
        type: "question",
        title: "태블릿에서도 쓸 수 있나요? 범위에서 빠진 이유가 궁금해요",
        body: "PRD 범위 제외 항목 '태블릿 지원'에 대한 질문입니다.",
        status: "new",
        author: "5",
        createdAt: at(25, 13, 40),
        timeline: [event("created", "5", at(25, 13, 40))],
      }),
      post(12, {
        type: "bug",
        title: "'신상품' 탭 상품 순서가 등록 순서가 아니에요",
        steps: "1. 홈을 연다\n2. '신상품' 탭을 누른다",
        expected: "상품 B → 상품 A",
        actual: "상품 A → 상품 B",
        body: "iPhone 15 · iOS 18 · 앱",
        device: "ios",
        screenId: "home",
        links: ["TC-1.1-E1", "FR-1.1-002"],
        issues: [issue(1201)],
        status: "retest",
        author: "4",
        assignee: "2",
        createdAt: at(25, 10, 31),
        attachments: [
          {
            url: "/prd2qa/shots/home/asia.webp",
            contentType: "image/webp",
            size: 135_000,
            name: "home.webp",
          },
        ],
        timeline: [
          event("created", "4", at(25, 10, 31)),
          event("status", "1", at(25, 11, 2), { from: "new", to: "fixing" }),
          event("assignee", "1", at(25, 11, 2), { from: null, to: ref("2") }),
          event("issue_added", "1", at(25, 11, 2), { issue: issue(1201) }),
          comment(
            "1",
            "정렬 기준을 등록 시각으로 고쳤습니다. 테스트 서버에 반영했어요. @PM 재검증 부탁드려요. 같은 원인은 #PS-9 에서도 봐 주세요.",
            "2",
            at(25, 15, 40),
            issue(1201),
            ["1"],
          ),
          event("status", "2", at(25, 15, 41), {
            from: "fixing",
            to: "retest",
          }),
        ],
      }),
      post(11, {
        type: "bug",
        title: "옵션을 바꾸면 수량이 1로 돌아가요",
        body: "수량을 3으로 고른 뒤 옵션을 바꾸면 수량이 1이 됩니다.",
        device: "both",
        screenId: "product-list",
        status: "new",
        author: "5",
        createdAt: at(25, 13, 2),
        timeline: [event("created", "5", at(25, 13, 2))],
      }),
      post(9, {
        type: "bug",
        title: "수량을 1 아래로 줄일 수 있어요",
        body: "장바구니에서 '-'를 누르면 0이 됩니다.",
        screenId: "cart",
        links: ["FR-1.3-002"],
        issues: [issue(1199)],
        status: "fixing",
        author: "4",
        assignee: "2",
        createdAt: at(25, 11, 30),
        timeline: [
          event("created", "4", at(25, 11, 30)),
          event("status", "1", at(25, 11, 40), { from: "new", to: "fixing" }),
          comment("2", "수정 중입니다.", "2", at(25, 12, 0)),
          // PS-12's comment 1 mentions #PS-9.
          event("referenced", "2", at(25, 15, 40), {
            code: "PS-12",
            title: "'신상품' 탭 상품 순서가 등록 순서가 아니에요",
            commentId: "1",
          }),
        ],
      }),
      post(13, {
        type: "opinion",
        title: "'Popular' 탭 이름을 '인기'로 바꾸면 좋겠어요",
        body: "영어 탭 이름보다 한국어가 고객에게 익숙할 것 같아요.",
        screenId: "home",
        links: ["FR-1.1-001"],
        status: "closed",
        resolution: "handled_by_data",
        author: "5",
        createdAt: at(25, 10, 45),
        timeline: [
          event("created", "5", at(25, 10, 45)),
          comment(
            "3",
            "탭 이름은 관리자 화면 '카테고리'에서 바꿀 수 있어 운영 데이터로 처리할게요.",
            "1",
            at(25, 11, 10),
          ),
          event("status", "1", at(25, 11, 11), {
            from: "new",
            to: "closed",
            resolution: "handled_by_data",
          }),
        ],
      }),
      post(10, {
        type: "opinion",
        title: "결제 완료 화면에 '홈으로' 버튼을 더 크게 해 주세요",
        body: "버튼이 작아서 누르기 어려워요.",
        screenId: "cart",
        status: "closed",
        resolution: "implemented",
        author: "4",
        createdAt: at(24, 17, 10),
        timeline: [
          event("created", "4", at(24, 17, 10)),
          event("status", "1", at(24, 18, 0), {
            from: "new",
            to: "closed",
            resolution: "implemented",
          }),
        ],
      }),
      post(14, {
        type: "question",
        title: "배너 '여름 특가 30% 할인'은 실제 진행 중인 할인인가요?",
        body: "배너에 30% 할인이 보이는데 실제 판매가에는 할인이 없어요.",
        screenId: "home",
        links: ["FR-1.1-001"],
        status: "closed",
        author: "4",
        createdAt: at(25, 11, 5),
        timeline: [
          event("created", "4", at(25, 11, 5)),
          comment(
            "4",
            "테스트 서버의 예시 배너입니다. 운영 전환 때 실제 배너로 바꿉니다.",
            "1",
            at(25, 11, 20),
          ),
          event("status", "1", at(25, 11, 21), { from: "new", to: "closed" }),
        ],
      }),
    ],
    uploads: new Map(),
    nextPostNo: 16,
    stories: [],
    nextStoryId: 1,
    notifications: [
      {
        id: "1",
        personId: "1",
        postCode: "PS-12",
        commentId: "1",
        actor: ref("2"),
        snippet:
          "정렬 기준을 등록 시각으로 고쳤습니다. 테스트 서버에 반영했어요. @PM 재검증 부탁드려요.",
        all: false,
        createdAt: at(25, 15, 40),
        readAt: null,
      },
      {
        id: "2",
        personId: "1",
        postCode: "PS-11",
        commentId: null,
        actor: ref("5"),
        snippet:
          "수량을 3으로 고른 뒤 옵션을 바꾸면 수량이 1이 됩니다. @전체",
        all: true,
        createdAt: at(25, 13, 2),
        readAt: at(25, 14, 0),
      },
    ],
    nextNotificationId: 3,
  };
}

const handleOf = (email: string) => email.split("@")[0] ?? email;

const SNIPPET_LENGTH = 120;

/** The API's check on `mentions`: `all` or active people, at most fifty. */
function mentionsProblem(
  mentions: unknown,
  people: Prd2qaPerson[],
): string | null {
  if (mentions === undefined) return null;
  if (!Array.isArray(mentions) || mentions.length > MAX_MENTIONS) {
    return `mentions must be at most ${MAX_MENTIONS} IDs`;
  }
  const active = new Set(people.filter((p) => p.active).map((p) => p.id));
  return mentions.every(
    (target) =>
      target === ALL_MENTION ||
      (typeof target === "string" && active.has(target)),
  )
    ? null
    : "mentions must be all or active people";
}

/**
 * One notification per person a text calls on (everyone for `all`), none
 * for the writer, none for someone `before` already reached.
 */
function notify(
  db: Store,
  {
    mentions,
    before = [],
    actor,
    postCode,
    commentId,
    text,
    at,
  }: {
    mentions: MentionTarget[];
    before?: MentionTarget[];
    actor: Prd2qaActor;
    postCode: string;
    commentId: string | null;
    text: string;
    at: string;
  },
) {
  const reach = (targets: MentionTarget[]) => {
    const named = new Set(targets.filter((t) => t !== ALL_MENTION));
    const people = db.people.filter(
      (p) =>
        p.active &&
        p.id !== actor.id &&
        (named.has(p.id) || targets.includes(ALL_MENTION)),
    );
    return new Map(people.map((p) => [p.id, !named.has(p.id)]));
  };
  const already = reach(before);
  for (const [personId, isAll] of reach(mentions)) {
    if (already.has(personId)) continue;
    db.notifications.unshift({
      id: String(db.nextNotificationId++),
      personId,
      postCode,
      commentId,
      actor,
      snippet: text.slice(0, SNIPPET_LENGTH),
      all: isAll,
      createdAt: at,
      readAt: null,
    });
  }
}

/** A post's own text that can mention other posts. */
function postText(post: PostDetail) {
  return [post.body, post.steps, post.expected, post.actual]
    .filter(Boolean)
    .join("\n");
}

/**
 * Like the API: a `referenced` line on each post a newly written text
 * mentions as `#PS-12` and `before` did not, by its writer, once per post
 * that mentions it; not on the post itself, and nobody is notified.
 */
function referencePosts(
  db: Store,
  {
    source,
    text,
    before = "",
    commentId,
    actor,
    at,
  }: {
    source: PostDetail;
    text: string;
    before?: string;
    commentId: string | null;
    actor: Prd2qaActor;
    at: string;
  },
) {
  const postCodes = new Set(db.posts.map((post) => post.code));
  const codesIn = (value: string) =>
    new Set(
      splitMentions(value, {
        names: [],
        mentioned: new Set(),
        hasAll: false,
        postCodes,
      }).flatMap((segment) => (segment.kind === "post" ? [segment.code] : [])),
    );
  const old = codesIn(before);
  for (const code of codesIn(text)) {
    const target = db.posts.find((post) => post.code === code);
    if (!target || target === source || old.has(code)) continue;
    const mentionedBefore = target.timeline.some(
      (entry) =>
        entry.kind === "event" &&
        entry.event === "referenced" &&
        entry.data?.code === source.code,
    );
    if (mentionedBefore) continue;
    target.timeline.push({
      kind: "event",
      event: "referenced",
      data: { code: source.code, title: source.title, commentId },
      by: actor,
      at,
    });
  }
}

type StoryInput = {
  area?: string;
  baseId?: string;
  deleted?: boolean;
  titleKo?: string;
  titleEn?: string | null;
  steps?: string[];
  position?: number;
};

/** The API's checks on a story's titles and steps, by the same limits. */
function storyProblem(input: StoryInput, isNew: boolean) {
  const titleKo = input.titleKo?.trim();
  if ((isNew || input.titleKo !== undefined) && !titleKo) {
    return "titleKo is required";
  }
  if (titleKo && titleKo.length > 60) return "titleKo is too long";
  if ((input.titleEn ?? "").trim().length > 80) return "titleEn is too long";
  if (isNew && !input.steps) return "steps is required";
  if (
    input.steps &&
    (input.steps.length < 1 ||
      input.steps.length > 12 ||
      input.steps.some((step) => !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(step)))
  ) {
    return "steps must be 1-12 screen IDs";
  }
  return null;
}

const globalStore = globalThis as typeof globalThis & {
  __prd2qaMockStore?: Store;
};

function store(): Store {
  globalStore.__prd2qaMockStore ??= seedStore();
  return globalStore.__prd2qaMockStore;
}

function json(status: number, data: unknown, message = "OK", code?: string) {
  return new Response(
    JSON.stringify({
      statusCode: status,
      message,
      ...(code ? { code } : {}),
      data,
    }),
    { status, headers: { "Content-Type": "application/json" } },
  );
}

const storyGone = () =>
  json(
    404,
    null,
    "This story is no longer on the board",
    "PRD2QA_STORY_NOT_FOUND",
  );

function roleForEmail(email: string): Prd2qaRole {
  if (email.includes("dev")) return "dev";
  if (email.includes("client")) return "client";
  return "admin";
}

function toUser({ id, email, name, role }: Prd2qaPerson) {
  return { id, email, name, role };
}

/** `/posts/PS-12/comments` → `/posts/:/comments`; exact names win. */
function routePattern(parts: string[]) {
  const exact = `/${parts.join("/")}`;
  if (ROUTES.includes(exact)) return exact;
  return (
    ROUTES.find((route) => {
      const segments = route.split("/").filter(Boolean);
      return (
        segments.length === parts.length &&
        segments.every((segment, i) => segment === ":" || segment === parts[i])
      );
    }) ?? exact
  );
}

async function readJson<T>(body: BodyInit | null | undefined): Promise<T> {
  if (!body) return {} as T;
  const text =
    typeof body === "string" ? body : await new Response(body).text();
  return text ? (JSON.parse(text) as T) : ({} as T);
}

function withoutTimeline({ timeline: _timeline, ...post }: PostDetail) {
  return post;
}

export async function mockPrd2qaApi(
  pathWithQuery: string,
  init: { method: string; headers: Headers; body?: BodyInit | null },
): Promise<Response> {
  const url = new URL(pathWithQuery, "http://mock.local");
  const parts = url.pathname.split("/").filter(Boolean).map(decodeURIComponent);
  const route = `${init.method.toUpperCase()} ${routePattern(parts)}`;
  const db = store();
  const now = new Date().toISOString();

  if (route === "POST /auth/code") {
    return json(200, { expiresInSeconds: 600, resendAfterSeconds: 60 });
  }
  if (route === "POST /auth/verify") {
    const input = await readJson<{ email?: string; verificationCode?: string }>(
      init.body,
    );
    if (input.verificationCode !== MOCK_CODE) {
      return json(401, null, "The code is wrong or no longer valid.");
    }
    const email = (input.email ?? "").trim().toLowerCase();
    let found = db.people.find((p) => p.email === email);
    if (!found) {
      found = person(
        String(db.people.length + 1),
        email,
        email.split("@")[0] || "user",
        roleForEmail(email),
        null,
      );
      db.people.push(found);
    }
    found.lastLoginAt = now;
    found.pendingCode = null;
    return json(200, {
      token: `mock-${found.id}`,
      expiresAt: now,
      user: toUser(found),
    });
  }
  const hasAdmin = db.people.some((p) => p.role === "admin" && p.active);
  if (route === "GET /bootstrap/status") {
    return json(200, { needsAdmin: !hasAdmin });
  }
  if (route === "POST /bootstrap") {
    if (!init.headers.get("Authorization")) return json(401, null);
    if (hasAdmin) return json(409, null, "The board already has an admin.");
    const admin = person(
      String(db.people.length + 1),
      "admin@example.com",
      "Host admin",
      "admin",
      now,
    );
    db.people.push(admin);
    return json(200, {
      token: `mock-${admin.id}`,
      expiresAt: now,
      user: toUser(admin),
    });
  }
  if (route === "POST /attachments") {
    const form = await new Response(init.body, {
      headers: init.headers,
    }).formData();
    const file = form.get("file");
    if (!(file instanceof File)) return json(400, null, "file is required");
    const data = Buffer.from(await file.arrayBuffer()).toString("base64");
    const uploaded: Attachment = {
      url: `data:${file.type};base64,${data}`,
      contentType: file.type,
      size: file.size,
      name: file.name,
    };
    db.uploads.set(uploaded.url, uploaded);
    return json(201, uploaded);
  }

  const token = init.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  const me = db.people.find((p) => token === `mock-${p.id}` && p.active);
  if (!me) return json(401, null, "Unauthorized");
  const actor: Prd2qaActor = { id: me.id, name: me.name };
  const isAdmin = me.role === "admin";
  const forbidden = () => json(403, null, "Forbidden");
  const findPost = () => db.posts.find((p) => p.code === parts[1]);
  const attachmentsFor = (urls: string[] = []) =>
    urls.flatMap((u) => {
      const found = db.uploads.get(u);
      return found ? [found] : [];
    });

  switch (route) {
    case "GET /me":
      return json(200, toUser(me));
    case "GET /people":
      return isAdmin ? json(200, db.people) : forbidden();
    case "GET /people/mentionable":
      return json(
        200,
        db.people
          .filter((p) => p.active)
          .map(
            (p): MentionablePerson => ({
              id: p.id,
              name: p.name,
              handle: handleOf(p.email),
              role: p.role,
            }),
          ),
      );
    case "GET /notifications": {
      const limit = Number(url.searchParams.get("limit") ?? 50);
      const before = url.searchParams.get("before");
      const mine = db.notifications.filter((n) => n.personId === me.id);
      const start = before ? mine.findIndex((n) => n.id === before) + 1 : 0;
      return json(
        200,
        mine.slice(start, start + limit).map(
          ({ personId: _p, ...n }): Prd2qaNotification => ({
            ...n,
            kind: "mention",
            postTitle: db.posts.find((p) => p.code === n.postCode)?.title ?? "",
          }),
        ),
      );
    }
    case "GET /notifications/unread-count":
      return json(200, {
        count: db.notifications.filter((n) => n.personId === me.id && !n.readAt)
          .length,
      });
    case "POST /notifications/read": {
      const input = await readJson<{ ids?: string[]; all?: boolean }>(
        init.body,
      );
      for (const n of db.notifications) {
        if (n.personId !== me.id || n.readAt) continue;
        if (input.all || input.ids?.includes(n.id)) n.readAt = now;
      }
      return json(200, {
        count: db.notifications.filter((n) => n.personId === me.id && !n.readAt)
          .length,
      });
    }
    case "POST /people": {
      if (!isAdmin) return forbidden();
      const input = await readJson<{
        email: string;
        name: string;
        role: Prd2qaRole;
      }>(init.body);
      const invited = person(
        String(db.people.length + 1),
        input.email.toLowerCase(),
        input.name,
        input.role,
        null,
      );
      db.people.push(invited);
      return json(201, { ...invited, inviteMail: "skipped" });
    }
    case "PATCH /people/:": {
      if (!isAdmin) return forbidden();
      const target = db.people.find((p) => p.id === parts[1]);
      if (!target) return json(404, null, "Not found");
      Object.assign(
        target,
        await readJson<{ role?: Prd2qaRole; active?: boolean }>(init.body),
      );
      return json(200, target);
    }
    case "GET /people/:/login-code": {
      if (!isAdmin) return forbidden();
      const target = db.people.find((p) => p.id === parts[1]);
      if (!target?.pendingCode) return json(404, null, "No pending code");
      return json(200, { code: "482913", ...target.pendingCode });
    }
    case "GET /screens/status":
      return json(
        200,
        Object.entries(db.history).map(([screenId, changes]) => ({
          screenId,
          status: changes[0].to,
          by: changes[0].by,
          at: changes[0].at,
        })),
      );
    case "GET /screens/:/history":
      return json(200, db.history[parts[1]] ?? []);
    case "PUT /screens/:/status": {
      if (me.role === "client") return forbidden();
      const screenId = parts[1];
      const { status, tcIds = [] } = await readJson<{
        status: ScreenStatus;
        tcIds?: string[];
      }>(init.body);
      if (status === "done") {
        const passed = tcIds.every((tcId) =>
          db.checks.some(
            (c) =>
              c.screenId === screenId &&
              c.tcId === tcId &&
              c.role === "client" &&
              c.result === "pass",
          ),
        );
        const hasOpenBug = db.posts.some(
          (p) => p.screenId === screenId && p.type === "bug" && isOpenPost(p),
        );
        if (!passed || hasOpenBug) {
          return json(409, null, "Not every TC passed or a bug is open");
        }
      }
      const from = db.history[screenId]?.[0]?.to ?? null;
      db.history[screenId] = [
        { from, to: status, by: actor, at: now },
        ...(db.history[screenId] ?? []),
      ];
      return json(200, { screenId, status, by: actor, at: now });
    }
    case "GET /tc-checks": {
      const screenId = url.searchParams.get("screenId");
      return json(
        200,
        db.checks
          .filter((c) => c.screenId === screenId)
          .map(({ screenId: _s, ...c }) => c),
      );
    }
    case "PUT /tc-checks/:": {
      const tcId = parts[1];
      const input = await readJson<{
        screenId: string;
        role: TcCheck["role"];
        result: "pass" | "fail" | "clear";
      }>(init.body);
      if (!isAdmin && me.role !== input.role) return forbidden();
      db.checks = db.checks.filter(
        (c) =>
          !(
            c.screenId === input.screenId &&
            c.tcId === tcId &&
            c.role === input.role
          ),
      );
      if (input.result === "clear") return json(200, null);
      const saved = {
        screenId: input.screenId,
        tcId,
        role: input.role,
        result: input.result,
        by: actor,
        at: now,
        postCode: null,
      };
      db.checks.push(saved);
      return json(200, saved);
    }
    case "GET /posts": {
      const { screenId, type, state } = Object.fromEntries(url.searchParams);
      const list = db.posts
        .filter((p) => !screenId || p.screenId === screenId)
        .filter((p) => !type || p.type === type)
        .filter(
          (p) =>
            !state || (state === "open" ? isOpenPost(p) : p.status === state),
        )
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map(withoutTimeline);
      return json(200, list);
    }
    case "POST /posts": {
      const input = await readJson<{
        type: PostType;
        title: string;
        body: string;
        screenId?: string;
        links?: string[];
        issues?: string[];
        attachments?: string[];
        device?: PostDevice;
        steps?: string;
        expected?: string;
        actual?: string;
        mentions?: MentionTarget[];
      }>(init.body);
      const problem = mentionsProblem(input.mentions, db.people);
      if (problem) return json(400, null, problem);
      const created: PostDetail = {
        code: `PS-${db.nextPostNo++}`,
        type: input.type,
        title: input.title,
        body: input.body,
        device: input.device ?? null,
        steps: input.steps ?? null,
        expected: input.expected ?? null,
        actual: input.actual ?? null,
        screenId: input.screenId ?? null,
        links: input.links ?? [],
        issues: (input.issues ?? []).flatMap((u) => parseIssueLink(u) ?? []),
        status: "new",
        resolution: null,
        author: actor,
        assignee: null,
        attachments: attachmentsFor(input.attachments),
        createdAt: now,
        updatedAt: now,
        commentCount: 0,
        mentions: input.mentions ?? [],
        editedAt: null,
        timeline: [
          { kind: "event", event: "created", data: null, by: actor, at: now },
        ],
      };
      db.posts.unshift(created);
      referencePosts(db, {
        source: created,
        text: postText(created),
        commentId: null,
        actor,
        at: now,
      });
      notify(db, {
        mentions: created.mentions ?? [],
        actor,
        postCode: created.code,
        commentId: null,
        text: [created.steps, created.expected, created.actual, created.body]
          .filter(Boolean)
          .join("\n"),
        at: now,
      });
      for (const tcId of created.links) {
        const failed = db.checks
          .filter(
            (c) =>
              c.tcId === tcId &&
              c.screenId === created.screenId &&
              c.result === "fail" &&
              !c.postCode,
          )
          .sort((a, b) => b.at.localeCompare(a.at))[0];
        if (failed) failed.postCode = created.code;
      }
      return json(201, withoutTimeline(created));
    }
    case "GET /posts/:": {
      const found = findPost();
      return found ? json(200, found) : json(404, null, "Not found");
    }
    case "PATCH /posts/:": {
      const found = findPost();
      if (!found) return json(404, null, "Not found");
      const input = await readJson<{
        status?: PostStatus;
        resolution?: PostResolution;
        type?: PostType;
        device?: PostDevice | null;
        assignee?: string | null;
        addIssue?: string;
        title?: string;
        body?: string;
        steps?: string;
        expected?: string;
        actual?: string;
        mentions?: MentionTarget[];
      }>(init.body);
      const contentKeys = [
        "title",
        "body",
        "steps",
        "expected",
        "actual",
        "mentions",
      ] as const;
      if (contentKeys.some((key) => input[key] !== undefined)) {
        if (!isAdmin && found.author.id !== me.id) return forbidden();
        const bugOnly = (["steps", "expected", "actual"] as const).some(
          (key) => input[key] !== undefined,
        );
        if (bugOnly && found.type !== "bug") {
          return json(400, null, "steps, expected and actual are for bugs");
        }
        if (input.title !== undefined && !input.title.trim()) {
          return json(400, null, "title is required");
        }
        const problem = mentionsProblem(input.mentions, db.people);
        if (problem) return json(400, null, problem);
        const textBefore = postText(found);
        const changed: string[] = [];
        for (const key of [
          "title",
          "body",
          "steps",
          "expected",
          "actual",
        ] as const) {
          const value = input[key];
          if (value === undefined) continue;
          const next =
            key === "title" || key === "body" ? value : value.trim() || null;
          if (next !== (found[key] ?? (key === "body" ? "" : null))) {
            changed.push(key);
            found[key] = next as never;
          }
        }
        if (changed.length > 0) {
          found.timeline.push({
            kind: "event",
            event: "edited",
            data: { fields: changed },
            by: actor,
            at: now,
          });
          found.editedAt = now;
          referencePosts(db, {
            source: found,
            text: postText(found),
            before: textBefore,
            commentId: null,
            actor,
            at: now,
          });
        }
        if (input.mentions) {
          notify(db, {
            mentions: input.mentions,
            before: found.mentions ?? [],
            actor,
            postCode: found.code,
            commentId: null,
            text: found.body,
            at: now,
          });
          found.mentions = input.mentions;
        }
      }
      if (
        input.device !== undefined &&
        input.device !== (found.device ?? null)
      ) {
        found.timeline.push({
          kind: "event",
          event: "device",
          data: { from: found.device ?? null, to: input.device },
          by: actor,
          at: now,
        });
        found.device = input.device;
      }
      if (input.type && input.type !== found.type) {
        found.timeline.push({
          kind: "event",
          event: "type",
          data: { from: found.type, to: input.type },
          by: actor,
          at: now,
        });
        found.type = input.type;
      }
      if (
        input.assignee !== undefined &&
        input.assignee !== (found.assignee?.id ?? null)
      ) {
        const next = db.people.find((p) => p.id === input.assignee);
        const to = next ? { id: next.id, name: next.name } : null;
        found.timeline.push({
          kind: "event",
          event: "assignee",
          data: { from: found.assignee, to },
          by: actor,
          at: now,
        });
        found.assignee = to;
      }
      let resolution = input.resolution ?? null;
      if (input.status === "closed" && !resolution) {
        if (found.type === "bug" && found.status === "retest") {
          resolution = "fixed";
        } else if (found.status !== "closed") {
          return json(400, null, "resolution is required to close");
        } else {
          resolution = found.resolution;
        }
      }
      if (
        input.resolution &&
        !RESOLUTIONS[found.type].includes(input.resolution)
      ) {
        return json(400, null, "resolution does not fit the type");
      }
      if (
        input.status &&
        (input.status !== found.status || resolution !== found.resolution)
      ) {
        found.timeline.push({
          kind: "event",
          event: "status",
          data: {
            from: found.status,
            to: input.status,
            ...(resolution ? { resolution } : {}),
          },
          by: actor,
          at: now,
        });
        found.status = input.status;
        found.resolution = input.status === "closed" ? resolution : null;
      }
      const added = input.addIssue ? parseIssueLink(input.addIssue) : null;
      if (added) {
        found.issues.push(added);
        found.timeline.push({
          kind: "event",
          event: "issue_added",
          data: { issue: added },
          by: actor,
          at: now,
        });
      }
      found.updatedAt = now;
      return json(200, found);
    }
    case "POST /posts/:/comments": {
      const found = findPost();
      if (!found) return json(404, null, "Not found");
      const input = await readJson<{
        text: string;
        issue?: string;
        attachments?: string[];
        mentions?: MentionTarget[];
      }>(init.body);
      const problem = mentionsProblem(input.mentions, db.people);
      if (problem) return json(400, null, problem);
      const entry: PostComment = {
        kind: "comment",
        // Past every ID used so far, so one freed by a delete is not reused.
        id: String(
          Math.max(
            found.timeline.length,
            ...found.timeline.map((entry) =>
              entry.kind === "comment" ? Number(entry.id) || 0 : 0,
            ),
          ) + 1,
        ),
        text: input.text,
        issue: input.issue ? parseIssueLink(input.issue) : null,
        attachments: attachmentsFor(input.attachments),
        author: actor,
        at: now,
        mentions: input.mentions ?? [],
      };
      found.timeline.push(entry);
      found.commentCount += 1;
      referencePosts(db, {
        source: found,
        text: entry.text,
        commentId: entry.id,
        actor,
        at: now,
      });
      notify(db, {
        mentions: entry.mentions ?? [],
        actor,
        postCode: found.code,
        commentId: entry.id,
        text: entry.text,
        at: now,
      });
      return json(201, entry);
    }
    case "DELETE /posts/:/comments/:": {
      const found = findPost();
      if (!found) return json(404, null, "Not found");
      const comment = found.timeline.find(
        (entry): entry is PostComment =>
          entry.kind === "comment" && entry.id === parts[3],
      );
      if (!comment) return json(404, null, "No such comment");
      if (!isAdmin && comment.author.id !== me.id) return forbidden();
      found.timeline = found.timeline.filter((entry) => entry !== comment);
      found.commentCount -= 1;
      db.notifications = db.notifications.filter(
        (n) => !(n.postCode === found.code && n.commentId === comment.id),
      );
      return json(200, found);
    }
    case "GET /stories": {
      const area = url.searchParams.get("area");
      return json(
        200,
        db.stories.filter((story) => !area || story.area === area),
      );
    }
    case "POST /stories": {
      const input = await readJson<StoryInput>(init.body);
      if (!input.area) return json(400, null, "area is required");
      if (input.deleted && !input.baseId) {
        return json(400, null, "deleted needs baseId");
      }
      const problem = input.deleted ? null : storyProblem(input, true);
      if (problem) return json(400, null, problem);
      const values = input.deleted
        ? { deleted: true }
        : {
            titleKo: input.titleKo?.trim() ?? null,
            titleEn: input.titleEn?.trim() || null,
            steps: input.steps ?? null,
            ...(input.position !== undefined
              ? { position: input.position }
              : {}),
            deleted: false,
          };
      const existing = input.baseId
        ? db.stories.find(
            (story) =>
              story.area === input.area && story.baseId === input.baseId,
          )
        : undefined;
      if (existing) {
        Object.assign(existing, values, { by: actor, at: now });
        return json(201, existing);
      }
      const created: StoryRecord = {
        id: String(db.nextStoryId++),
        area: input.area,
        baseId: input.baseId ?? null,
        titleKo: null,
        titleEn: null,
        steps: null,
        position: null,
        ...values,
        createdBy: actor,
        createdAt: now,
        by: actor,
        at: now,
      };
      db.stories.push(created);
      return json(201, created);
    }
    case "PUT /stories/order": {
      const input = await readJson<{ area: string; items: StoryOrderItem[] }>(
        init.body,
      );
      for (const item of input.items) {
        let found =
          "id" in item
            ? db.stories.find((story) => story.id === item.id)
            : db.stories.find(
                (story) =>
                  story.area === input.area && story.baseId === item.baseId,
              );
        if ("id" in item && (!found || found.deleted)) {
          return storyGone();
        }
        if (!found && "baseId" in item) {
          found = {
            id: String(db.nextStoryId++),
            area: input.area,
            baseId: item.baseId,
            titleKo: null,
            titleEn: null,
            steps: null,
            position: null,
            deleted: false,
            createdBy: actor,
            createdAt: now,
            by: actor,
            at: now,
          };
          db.stories.push(found);
        }
        if (found)
          Object.assign(found, { position: item.position, by: actor, at: now });
      }
      return json(
        200,
        db.stories.filter((story) => story.area === input.area),
      );
    }
    case "PATCH /stories/:": {
      const found = db.stories.find((story) => story.id === parts[1]);
      if (!found || found.deleted) {
        return storyGone();
      }
      const input = await readJson<StoryInput>(init.body);
      const problem = storyProblem(input, false);
      if (problem) return json(400, null, problem);
      if (input.titleKo !== undefined) {
        found.titleKo = input.titleKo.trim();
        found.titleEn = input.titleEn?.trim() || null;
      }
      if (input.steps) found.steps = input.steps;
      if (input.position !== undefined) found.position = input.position;
      Object.assign(found, { by: actor, at: now });
      return json(200, found);
    }
    case "DELETE /stories/:": {
      const found = db.stories.find((story) => story.id === parts[1]);
      if (!found || found.deleted) {
        return storyGone();
      }
      if (found.baseId)
        Object.assign(found, { deleted: true, by: actor, at: now });
      else db.stories = db.stories.filter((story) => story !== found);
      return json(200, null);
    }
    case "POST /attachments/upload-token":
      return json(201, {
        token: "mock-upload",
        uploadUrl: "/prd2qa/api/attachments",
        maxBytes: 50 * 1024 * 1024,
      });
    default:
      return json(404, null, `No sample answer for ${route}`);
  }
}
// @magic-end:sample
