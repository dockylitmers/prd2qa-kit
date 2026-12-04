import type { StoryFormProblem } from "@/features/prd2qa/lib/stories";
import type {
  PostDevice,
  PostResolution,
  PostStatus,
  PostType,
  Prd2qaRole,
} from "@/features/prd2qa/types/api";
import type { Prd2qaLang, ScreenStatus } from "@/features/prd2qa/types/content";

export type BugField = "steps" | "expected" | "actual";

/** Board screen copy. Content text comes from docs/prd2qa and docs/srs. */
export type Prd2qaText = {
  menu: string;
  storyboard: string;
  prd: string;
  discussions: string;
  guide: string;
  people: string;
  notifications: string;
  /** Read out next to the menu while something is unread. */
  hasUnread: string;
  language: string;
  account: string;
  logout: string;
  status: Record<ScreenStatus, string>;
  statusAria: (status: string) => string;
  storyboardPage: {
    area: string;
    legend: string;
    stories: string;
    screens: string;
    more: (hidden: number) => string;
    less: string;
    listView: string;
    diagramView: string;
    empty: string;
  };
  storyEdit: {
    edit: string;
    done: string;
    add: string;
    change: string;
    delete: string;
    moveUp: string;
    moveDown: string;
    noStories: string;
    newStory: string;
    editStory: string;
    titleKo: string;
    titleEn: string;
    steps: string;
    stepCount: (count: number, max: number) => string;
    findScreen: string;
    noMatch: string;
    addStep: (screen: string) => string;
    removeStep: (screen: string) => string;
    stepUp: (screen: string) => string;
    stepDown: (screen: string) => string;
    save: string;
    cancel: string;
    deleteQuestion: (title: string) => string;
    problems: Record<StoryFormProblem, string>;
    saveFailed: string;
    actionFailed: string;
    storyGone: string;
    storyBusy: string;
    storyBusyAction: string;
  };
  screenBox: {
    bugs: (count: number) => string;
    opinions: (count: number) => string;
    /** Open bugs and opinions together, when a screen has both. */
    issues: (count: number) => string;
    breakdown: (issues: { bugs: number; opinions: number }) => string;
    aria: (
      name: string,
      status: string,
      issues: { bugs: number; opinions: number },
    ) => string;
  };
  detail: {
    back: string;
    screen: string;
    shots: string;
    contents: string;
    requirements: string;
    recent: string;
    noChange: string;
    doneRule: string;
    goTo: (name: string) => string;
    notInSrs: string;
    tcHead: [string, string, string, string, string];
    added: string;
    notYet: string;
    /** A TC whose development is still under way (content `wip`). */
    inDevelopment: string;
    pass: string;
    fail: string;
    undo: string;
    postBug: string;
    otherTcs: string;
    githubSource: (refs: string) => string;
    discussTc: string;
    /** The writing button on each screen element. */
    discussElement: (element: string) => string;
    noRequirements: string;
    statusFailed: string;
  };
  post: {
    newPost: string;
    type: string;
    types: Record<PostType, string>;
    statuses: Record<PostStatus, string>;
    resolutions: Record<PostResolution, string>;
    /** Heads the reasons in the status menu. */
    closeAs: string;
    /** Under a post closed as merged. */
    mergedHint: string;
    edit: string;
    editPost: string;
    edited: string;
    /** The mentions, as a changed field in the edit record. */
    mentionsField: string;
    /** Beside the type of a closed post, which cannot change. */
    typeLocked: string;
    save: string;
    title: string;
    body: string;
    device: string;
    /** Choices in the form. */
    devices: Record<PostDevice, string>;
    /** Tags on a post. */
    deviceTags: Record<PostDevice, string>;
    bugFields: Record<BugField, string>;
    /** Examples shown in a bug's empty fields. */
    bugFieldHints: Record<BugField, string>;
    /** A bug's body: what else the reporter has to say. */
    moreDetails: string;
    /** Under the text when a non-bug carries what the bug fields hold. */
    bugFieldsMerged: string;
    element: string;
    tcs: string;
    /** Under the picks once the screen element and TCs reach the limit. */
    linksFull: (max: number) => string;
    noneChosen: string;
    showOnShot: (item: string) => string;
    screen: string;
    noScreen: string;
    issues: string;
    issuePlaceholder: string;
    linkIssue: string;
    link: string;
    issueLink: string;
    attach: string;
    cancel: string;
    submit: string;
    comment: string;
    commentButton: string;
    deleteComment: string;
    deleteCommentQuestion: string;
    deleteCommentNote: string;
    deleted: string;
    fixed: string;
    retestPass: string;
    retestFail: string;
    changeStatus: string;
    assignee: string;
    noAssignee: string;
    resolution: string;
    noPosts: string;
    titleRequired: string;
    fileTooLarge: (maxMb: number) => string;
    uploadFailed: string;
    requestFailed: string;
    events: {
      created: string;
      status: (from: string, to: string) => string;
      issue: (key: string) => string;
      issueRemoved: (key: string) => string;
      assignee: (name: string) => string;
      type: (from: string, to: string) => string;
      device: (from: string, to: string) => string;
      edited: (fields: string) => string;
      /**
       * Another post mentioned this one: the words before and after that
       * post's code and title, which link to it.
       */
      referenced: { before: string; after: string };
      other: (action: string) => string;
    };
  };
  mention: {
    /** Everyone: what the text says after `@`. */
    all: string;
    allDetail: string;
    roles: Record<Prd2qaRole, string>;
    people: string;
    posts: string;
  };
  dropdown: {
    search: string;
    noMatch: string;
  };
  notificationsPage: {
    markAllRead: string;
    empty: string;
    mentioned: (name: string) => string;
    mentionedAll: (name: string) => string;
    unread: string;
    more: string;
  };
  discussionsPage: {
    all: string;
    open: string;
    closed: string;
    state: string;
    allScreens: string;
    none: string;
    openScreen: string;
    head: [string, string, string, string, string, string, string];
  };
  guidePage: {
    empty: string;
  };
  prdPage: {
    version: (version: string) => string;
    overview: string;
    story: string;
    features: string;
    head: [string, string, string, string, string];
  };
  peoplePage: {
    invite: string;
    email: string;
    name: string;
    role: string;
    roles: Record<Prd2qaRole, string>;
    state: string;
    active: string;
    inactive: string;
    deactivate: string;
    activate: string;
    lastLogin: string;
    never: string;
    loginCode: string;
    showCode: string;
    codeUntil: (time: string) => string;
    mailFailed: string;
    invited: string;
    invitedNoMail: string;
  };
  login: {
    title: string;
    email: string;
    getCode: string;
    code: string;
    submit: string;
    resend: string;
    changeEmail: string;
    codeSent: (email: string) => string;
    invalidEmail: string;
    invalidCode: string;
    tooMany: string;
    or: string;
    startAsAdmin: (service: string) => string;
    superAdminOnly: (service: string) => string;
    adminExists: string;
  };
};

export const prd2qaText: Record<Prd2qaLang, Prd2qaText> = {
  ko: {
    menu: "주요 메뉴",
    storyboard: "스토리보드",
    prd: "PRD",
    discussions: "논의",
    guide: "안내",
    people: "사람",
    notifications: "알림",
    hasUnread: "읽지 않은 알림 있음",
    language: "언어",
    account: "계정",
    logout: "로그아웃",
    status: {
      plan: "기획",
      dev: "개발중",
      built: "구현 완료",
      review: "검수중",
      done: "검수완료",
    },
    statusAria: (status) => `상태: ${status}`,
    storyboardPage: {
      area: "영역",
      legend: "상태 아이콘",
      stories: "주요 유저스토리",
      screens: "화면",
      more: (hidden) => `펼치기 (+${hidden})`,
      less: "접기",
      listView: "목록으로 보기",
      diagramView: "다이어그램으로 보기",
      empty: "아직 화면이 없어요",
    },
    storyEdit: {
      edit: "편집",
      done: "완료",
      add: "스토리 추가",
      change: "수정",
      delete: "삭제",
      moveUp: "위로",
      moveDown: "아래로",
      noStories: "아직 스토리가 없어요",
      newStory: "새 스토리",
      editStory: "스토리 수정",
      titleKo: "제목",
      titleEn: "English title (선택)",
      steps: "단계",
      stepCount: (count, max) => `${count}/${max}`,
      findScreen: "화면 이름으로 찾기",
      noMatch: "맞는 화면이 없어요",
      addStep: (screen) => `${screen} 단계로 넣기`,
      removeStep: (screen) => `${screen} 빼기`,
      stepUp: (screen) => `${screen} 앞으로`,
      stepDown: (screen) => `${screen} 뒤로`,
      save: "저장",
      cancel: "취소",
      deleteQuestion: (title) => `'${title}' 스토리를 삭제할까요?`,
      problems: {
        titleRequired: "제목을 입력해 주세요",
        titleTooLong: "제목은 60자까지 쓸 수 있어요",
        titleEnTooLong: "English title은 80자까지 쓸 수 있어요",
        stepsRequired: "단계를 하나 이상 골라 주세요",
        tooManySteps: "단계는 12개까지 고를 수 있어요",
      },
      saveFailed: "저장하지 못했어요. 잠시 후 다시 시도해 주세요",
      actionFailed: "반영하지 못했어요. 잠시 후 다시 시도해 주세요",
      storyGone: "이미 삭제된 스토리예요. 목록을 새로 불러왔어요",
      storyBusy:
        "다른 사람이 방금 이 스토리를 바꿨어요. 목록을 새로 불러왔으니 다시 저장해 주세요",
      storyBusyAction:
        "다른 사람이 방금 스토리를 바꿨어요. 목록을 새로 불러왔으니 다시 해 주세요",
    },
    screenBox: {
      bugs: (count) => `버그 ${count}`,
      opinions: (count) => `의견 ${count}`,
      issues: (count) => `이슈 ${count}`,
      breakdown: ({ bugs, opinions }) => `버그 ${bugs} · 의견 ${opinions}`,
      aria: (name, status, { bugs, opinions }) =>
        `${name}, 상태 ${status}${bugs ? `, 열린 버그 ${bugs}개` : ""}${opinions ? `, 열린 의견 ${opinions}개` : ""}, 상세 보기`,
    },
    detail: {
      back: "스토리보드로",
      screen: "화면",
      shots: "캡처",
      contents: "화면요소",
      requirements: "요구사항",
      recent: "최근 변경",
      noChange: "없음",
      doneRule: "검수완료: TC 모두 통과 · 열린 버그 0",
      goTo: (name) => `${name}(으)로 이동`,
      notInSrs: "SRS에 없음",
      tcHead: ["TC", "확인할 것", "요구사항", "개발자 확인", "고객사 확인"],
      added: "추가",
      notYet: "확인 전",
      inDevelopment: "개발 중",
      pass: "확인완료",
      fail: "실패",
      undo: "되돌리기",
      postBug: "글 남기기",
      otherTcs: "그 밖의 TC",
      githubSource: (refs) => `GitHub ${refs}`,
      discussTc: "이 TC로 논의 남기기",
      discussElement: (element) => `${element} 화면요소로 논의 남기기`,
      noRequirements: "연결된 요구사항이 없어요",
      statusFailed: "상태를 바꾸지 못했어요",
    },
    post: {
      newPost: "새 글",
      type: "종류",
      types: { bug: "버그", opinion: "의견", question: "질문" },
      statuses: {
        new: "접수",
        triaged: "확인됨",
        fixing: "수정 중",
        retest: "재검증 대기",
        reviewing: "검토 중",
        reviewed: "검토 완료/구현 대기",
        implementing: "구현 중",
        answered: "답변 완료",
        pending: "보류",
        closed: "닫힘",
      },
      resolutions: {
        handled_by_data: "운영 데이터로 처리",
        implemented: "구현 완료",
        declined: "반영 안 함",
        merged: "다른 논의와 통합",
        fixed: "수정 완료",
        cannot_reproduce: "재현 안 됨",
        intended: "의도된 동작",
        answered: "답변 완료",
        not_needed: "더 이상 필요 없음",
      },
      closeAs: "닫기 · 이유",
      mergedHint: "어느 논의와 통합했는지 댓글에 #으로 남겨 주세요",
      edit: "수정",
      editPost: "논의 수정",
      edited: "수정됨",
      mentionsField: "언급",
      typeLocked: "닫힌 글은 다시 열어야 종류를 바꿀 수 있어요",
      save: "저장",
      title: "제목",
      body: "내용",
      device: "기기",
      devices: { ios: "iOS", android: "Android", both: "둘 다" },
      deviceTags: { ios: "iOS", android: "Android", both: "iOS·Android" },
      bugFields: { steps: "재현", expected: "기대", actual: "실제" },
      bugFieldHints: {
        steps: "1. 홈에서 상품 카드를 누른다 2. …",
        expected: "상품 상세가 열린다",
        actual: "아무 일도 일어나지 않는다",
      },
      moreDetails: "추가 설명",
      bugFieldsMerged: "버그 칸에 쓴 재현·기대·실제는 내용 앞에 붙여 남겨요",
      element: "화면요소",
      tcs: "TC",
      linksFull: (max) => `화면요소와 TC는 합쳐 ${max}개까지 고를 수 있어요`,
      noneChosen: "선택 안 함",
      showOnShot: (item) => `캡처에서 ${item} 보기`,
      screen: "화면",
      noScreen: "화면 없음",
      issues: "이슈",
      issuePlaceholder: "이슈 주소 (GitHub·Jira·Linear)",
      linkIssue: "이슈 연결",
      link: "연결",
      issueLink: "이슈 링크",
      attach: "사진·영상 첨부",
      cancel: "취소",
      submit: "남기기",
      comment: "댓글",
      commentButton: "댓글 남기기",
      deleteComment: "댓글 삭제",
      deleteCommentQuestion: "이 댓글을 삭제할까요?",
      deleteCommentNote: "삭제하면 되돌릴 수 없어요.",
      deleted: "삭제했어요",
      fixed: "수정 완료",
      retestPass: "재검증 통과",
      retestFail: "재검증 실패",
      changeStatus: "상태",
      assignee: "담당",
      noAssignee: "없음",
      resolution: "닫는 이유",
      noPosts: "아직 글이 없어요",
      titleRequired: "제목을 입력해 주세요",
      fileTooLarge: (maxMb) =>
        `파일이 너무 커요. ${maxMb}MB까지 올릴 수 있어요`,
      uploadFailed: "첨부를 올리지 못했어요",
      requestFailed: "잠시 후 다시 시도해 주세요",
      events: {
        created: "글을 남김",
        status: (from, to) => `상태 ${from} → ${to}`,
        issue: (key) => `이슈 ${key} 연결`,
        issueRemoved: (key) => `이슈 ${key} 연결 해제`,
        assignee: (name) => `담당 ${name}`,
        type: (from, to) => `종류 ${from} → ${to}`,
        device: (from, to) => `기기 ${from} → ${to}`,
        edited: (fields) => `내용 수정 (${fields})`,
        referenced: { before: "", after: "에서 이 논의를 언급함" },
        other: (action) => action,
      },
    },
    mention: {
      all: "전체",
      allDetail: "보드 사용자 모두",
      roles: { admin: "관리자", dev: "개발", client: "고객사" },
      people: "언급할 사람",
      posts: "언급할 논의",
    },
    dropdown: {
      search: "찾기",
      noMatch: "맞는 항목이 없어요",
    },
    notificationsPage: {
      markAllRead: "모두 읽음",
      empty: "아직 알림이 없어요",
      mentioned: (name) => `${name}님이 회원님을 언급했어요`,
      mentionedAll: (name) => `${name}님이 전체를 언급했어요`,
      unread: "읽지 않음",
      more: "더 보기",
    },
    discussionsPage: {
      all: "전체",
      open: "열림",
      closed: "닫힘",
      state: "상태",
      allScreens: "전체 화면",
      none: "조건에 맞는 글이 없어요",
      openScreen: "화면에서 보기",
      head: ["코드", "종류", "제목", "내용", "화면", "상태", "작성"],
    },
    guidePage: {
      empty: "아직 안내가 없어요",
    },
    prdPage: {
      version: (version) => `${version} 판`,
      overview: "개요·목적",
      story: "핵심 유저 스토리",
      features: "기능",
      head: ["기능 ID", "기능명", "핵심 목적", "상세 명세", "화면"],
    },
    peoplePage: {
      invite: "초대",
      email: "이메일",
      name: "이름",
      role: "역할",
      roles: { admin: "관리자", dev: "개발자", client: "고객사 검수자" },
      state: "상태",
      active: "활성",
      inactive: "비활성",
      deactivate: "비활성으로",
      activate: "다시 활성",
      lastLogin: "최근 로그인",
      never: "없음",
      loginCode: "대기 코드",
      showCode: "대기 코드 보기",
      codeUntil: (time) => `${time}까지`,
      mailFailed: "메일 안 감",
      invited: "초대 메일을 보냈어요",
      invitedNoMail:
        "초대했지만 메일을 보내지 못했어요. 로그인 코드를 직접 알려 주세요",
    },
    login: {
      title: "로그인",
      email: "이메일",
      getCode: "코드 받기",
      code: "확인 코드",
      submit: "로그인",
      resend: "코드 다시 받기",
      changeEmail: "이메일 바꾸기",
      codeSent: (email) => `${email}(으)로 6자리 코드를 보냈어요`,
      invalidEmail: "이메일 주소를 확인해 주세요",
      invalidCode:
        "코드가 맞지 않거나 더 쓸 수 없어요. 코드를 다시 받아 주세요",
      tooMany: "요청이 많아요. 잠시 후 다시 시도해 주세요",
      or: "또는",
      startAsAdmin: (service) => `${service} 관리자로 시작하기`,
      superAdminOnly: (service) => `${service} 최고 관리자만 시작할 수 있어요`,
      adminExists: "이미 관리자가 있어요. 초대받은 이메일로 로그인해 주세요",
    },
  },
  en: {
    menu: "Main menu",
    storyboard: "Storyboard",
    prd: "PRD",
    discussions: "Discussions",
    guide: "Guide",
    people: "People",
    notifications: "Notifications",
    hasUnread: "unread notifications",
    language: "Language",
    account: "Account",
    logout: "Log out",
    status: {
      plan: "Planning",
      dev: "In development",
      built: "Built",
      review: "In review",
      done: "Accepted",
    },
    statusAria: (status) => `Status: ${status}`,
    storyboardPage: {
      area: "Area",
      legend: "Status icons",
      stories: "Key user stories",
      screens: "Screens",
      more: (hidden) => `Show all (+${hidden})`,
      less: "Show less",
      listView: "List view",
      diagramView: "Diagram view",
      empty: "No screens yet",
    },
    storyEdit: {
      edit: "Edit",
      done: "Done",
      add: "Add story",
      change: "Edit",
      delete: "Delete",
      moveUp: "Move up",
      moveDown: "Move down",
      noStories: "No stories yet",
      newStory: "New story",
      editStory: "Edit story",
      titleKo: "Title (Korean)",
      titleEn: "English title (optional)",
      steps: "Steps",
      stepCount: (count, max) => `${count}/${max}`,
      findScreen: "Find a screen by name",
      noMatch: "No matching screen",
      addStep: (screen) => `Add ${screen} as a step`,
      removeStep: (screen) => `Remove ${screen}`,
      stepUp: (screen) => `Move ${screen} earlier`,
      stepDown: (screen) => `Move ${screen} later`,
      save: "Save",
      cancel: "Cancel",
      deleteQuestion: (title) => `Delete the story "${title}"?`,
      problems: {
        titleRequired: "Enter a title",
        titleTooLong: "The title can be up to 60 characters",
        titleEnTooLong: "The English title can be up to 80 characters",
        stepsRequired: "Pick at least one step",
        tooManySteps: "A story can have up to 12 steps",
      },
      saveFailed: "Could not save. Please try again shortly",
      actionFailed: "Could not apply that. Please try again shortly",
      storyGone: "This story was already deleted. The list is up to date now",
      storyBusy:
        "Someone else just changed this story. The list is up to date now; save again",
      storyBusyAction:
        "Someone else just changed the stories. The list is up to date now; try again",
    },
    screenBox: {
      bugs: (count) => `Bug ${count}`,
      opinions: (count) => `Opinion ${count}`,
      issues: (count) => `Issue ${count}`,
      breakdown: ({ bugs, opinions }) => `Bug ${bugs} · Opinion ${opinions}`,
      aria: (name, status, { bugs, opinions }) =>
        `${name}, status ${status}${bugs ? `, ${bugs} open bug${bugs > 1 ? "s" : ""}` : ""}${opinions ? `, ${opinions} open opinion${opinions > 1 ? "s" : ""}` : ""}, open detail`,
    },
    detail: {
      back: "Back to storyboard",
      screen: "Screen",
      shots: "Screenshots",
      contents: "Screen elements",
      requirements: "Requirements",
      recent: "Last change",
      noChange: "None",
      doneRule: "Accepted needs all TCs passed and no open bugs",
      goTo: (name) => `go to ${name}`,
      notInSrs: "Not in the SRS",
      tcHead: ["TC", "What to check", "Requirement", "Developer", "Client"],
      added: "Added",
      notYet: "Not yet",
      inDevelopment: "In development",
      pass: "Confirm",
      fail: "Fail",
      undo: "Undo",
      postBug: "Post a bug",
      otherTcs: "Other TCs",
      githubSource: (refs) => `GitHub ${refs}`,
      discussTc: "Start a discussion on this TC",
      discussElement: (element) =>
        `Start a discussion on the ${element} screen element`,
      noRequirements: "No linked requirements",
      statusFailed: "Couldn't change the status",
    },
    post: {
      newPost: "New post",
      type: "Type",
      types: { bug: "Bug", opinion: "Opinion", question: "Question" },
      statuses: {
        new: "New",
        triaged: "Triaged",
        fixing: "Fixing",
        retest: "Awaiting re-test",
        reviewing: "Under review",
        reviewed: "Ready to implement",
        implementing: "Implementing",
        answered: "Answered",
        pending: "Pending",
        closed: "Closed",
      },
      resolutions: {
        handled_by_data: "Handled by admin data",
        implemented: "Implemented",
        declined: "Declined",
        merged: "Merged into another post",
        fixed: "Fixed",
        cannot_reproduce: "Can't reproduce",
        intended: "Works as intended",
        answered: "Answered",
        not_needed: "No longer needed",
      },
      closeAs: "Close as",
      mergedHint: "Comment with # to say which post this went into",
      edit: "Edit",
      editPost: "Edit post",
      edited: "Edited",
      mentionsField: "mentions",
      typeLocked: "Reopen a closed post to change its type",
      save: "Save",
      title: "Title",
      body: "Details",
      device: "Device",
      devices: { ios: "iOS", android: "Android", both: "Both" },
      deviceTags: { ios: "iOS", android: "Android", both: "iOS·Android" },
      bugFields: {
        steps: "Steps to reproduce",
        expected: "Expected",
        actual: "Actual",
      },
      bugFieldHints: {
        steps: "1. Tap a product card on Home 2. …",
        expected: "The product detail opens",
        actual: "Nothing happens",
      },
      moreDetails: "More details",
      bugFieldsMerged:
        "What you wrote in the bug fields goes above the details",
      element: "Screen element",
      tcs: "TC",
      linksFull: (max) => `Up to ${max} screen elements and TCs in all`,
      noneChosen: "None",
      showOnShot: (item) => `Show ${item} on the screenshot`,
      screen: "Screen",
      noScreen: "No screen",
      issues: "Issues",
      issuePlaceholder: "Issue URL (GitHub, Jira, Linear)",
      linkIssue: "Link issue",
      link: "Link",
      issueLink: "Issue link",
      attach: "Attach photo/video",
      cancel: "Cancel",
      submit: "Post",
      comment: "Comment",
      commentButton: "Comment",
      deleteComment: "Delete comment",
      deleteCommentQuestion: "Delete this comment?",
      deleteCommentNote: "You cannot undo this.",
      deleted: "Deleted",
      fixed: "Fixed",
      retestPass: "Re-test passed",
      retestFail: "Re-test failed",
      changeStatus: "Status",
      assignee: "Assignee",
      noAssignee: "None",
      resolution: "Reason",
      noPosts: "No posts yet",
      titleRequired: "Enter a title",
      fileTooLarge: (maxMb) => `The file is too large. Up to ${maxMb}MB.`,
      uploadFailed: "Couldn't upload the file",
      requestFailed: "Please try again shortly",
      events: {
        created: "Posted",
        status: (from, to) => `Status ${from} → ${to}`,
        issue: (key) => `Linked issue ${key}`,
        issueRemoved: (key) => `Unlinked issue ${key}`,
        assignee: (name) => `Assigned to ${name}`,
        type: (from, to) => `Type ${from} → ${to}`,
        device: (from, to) => `Device ${from} → ${to}`,
        edited: (fields) => `Edited ${fields}`,
        referenced: { before: "Mentioned this post in ", after: "" },
        other: (action) => action,
      },
    },
    mention: {
      all: "all",
      allDetail: "Everyone on the board",
      roles: { admin: "Admin", dev: "Dev", client: "Client" },
      people: "People to mention",
      posts: "Posts to mention",
    },
    dropdown: {
      search: "Filter",
      noMatch: "Nothing matches",
    },
    notificationsPage: {
      markAllRead: "Mark all as read",
      empty: "No notifications yet",
      mentioned: (name) => `${name} mentioned you`,
      mentionedAll: (name) => `${name} mentioned everyone`,
      unread: "Unread",
      more: "Show more",
    },
    discussionsPage: {
      all: "All",
      open: "Open",
      closed: "Closed",
      state: "Status",
      allScreens: "All screens",
      none: "No posts match",
      openScreen: "Open on the screen",
      head: ["Code", "Type", "Title", "Details", "Screen", "Status", "Posted"],
    },
    guidePage: {
      empty: "No guide yet",
    },
    prdPage: {
      version: (version) => `Version ${version}`,
      overview: "Overview and purpose",
      story: "Core user story",
      features: "Features",
      head: ["ID", "Feature", "User value", "Specs", "Screens"],
    },
    peoplePage: {
      invite: "Invite",
      email: "Email",
      name: "Name",
      role: "Role",
      roles: { admin: "Admin", dev: "Developer", client: "Client reviewer" },
      state: "Status",
      active: "Active",
      inactive: "Inactive",
      deactivate: "Deactivate",
      activate: "Reactivate",
      lastLogin: "Last login",
      never: "Never",
      loginCode: "Pending code",
      showCode: "Show pending code",
      codeUntil: (time) => `until ${time}`,
      mailFailed: "Mail not sent",
      invited: "Invitation sent",
      invitedNoMail:
        "Invited, but the mail did not go out. Give them the sign-in code yourself.",
    },
    login: {
      title: "Log in",
      email: "Email",
      getCode: "Get code",
      code: "Code",
      submit: "Log in",
      resend: "Send the code again",
      changeEmail: "Change email",
      codeSent: (email) => `We sent a 6-digit code to ${email}`,
      invalidEmail: "Check the email address",
      invalidCode: "The code is wrong or no longer valid. Get a new code.",
      tooMany: "Too many tries. Please try again shortly.",
      or: "or",
      startAsAdmin: (service) => `Start as a ${service} admin`,
      superAdminOnly: (service) =>
        `Only a ${service} super admin can start the board`,
      adminExists:
        "The board already has an admin. Log in with your invited email.",
    },
  },
};
