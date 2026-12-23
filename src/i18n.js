const words = {
 appearance:['外观','外観','Appearance'], themeMode:['显示模式','表示モード','Theme'],
 themeSystem:['跟随系统','システムに合わせる','System'], themeLight:['浅色','ライト','Light'], themeDark:['深色','ダーク','Dark'],
 liveInfo:['演出信息','公演情報','Show information'], ticketInfo:['票务与取票','チケット・引取','Tickets and pickup'],
 tracking:['跟踪管理','追跡管理','Tracking'],
 memoryActionsGroup:['回忆记录','思い出を記録','Memories'],
 dataManagement:['数据管理','データ管理','Data management'],
 dueToday:['待处理提醒','対応が必要なリマインダー','Needs attention'],
 noUpcoming:['暂无后续提醒','今後のリマインダーはありません','No upcoming reminders'],
 noMatches:['没有符合条件的演出','条件に一致する公演がありません','No matching shows'],
 mainNav:['主要导航','メインナビゲーション','Main navigation'],
 checkArtist:['请核对艺人候选。','出演者候補をご確認ください。','Please verify the suggested artist.'],
 allDays:['全部','すべて','All'],
 today:['今天','今日','Today'], calendar:['月历','カレンダー','Calendar'], list:['我的 Live','マイライブ','My Lives'],
 add:['新增 Live','ライブを追加','Add Live'], edit:['编辑 Live','ライブを編集','Edit Live'], save:['保存 Live','保存','Save Live'],
 back:['返回','戻る','Back'], name:['演出名称','公演名','Show name'], date:['演出日期','公演日','Show date'],
 artists:['关联艺人','出演者','Artists'], artistHint:['输入艺人后点击添加','出演者を入力して追加','Enter an artist, then add'], addArtist:['添加艺人','出演者を追加','Add artist'], all:['全部艺人','すべての出演者','All artists'],
 announcement:['官宣链接','告知リンク','Announcement link'], saleUrl:['售票链接','販売リンク','Ticket sales link'], paymentUrl:['付款链接','支払いリンク','Payment link'], official:['官方电子票','公式電子チケット','Official e-ticket'],
 venue:['场地','会場','Venue'], platform:['售票平台','販売サイト','Ticket platform'], notes:['备注','メモ','Notes'], time:['开演时间','開演時刻','Start time'], end:['演出结束时间','終演日時','Show end'],
 details:['场地、售票和备注','会場・販売・メモ','Venue, ticketing and notes'], optional:['只填名称和日期就能收藏，其余信息可之后补。','公演名と公演日だけで保存できます。','Save with just a name and date. Add the rest later.'],
 showDays:['演出日','公演日','Shows'], ticketDays:['票务节点','チケット日程','Ticket dates'], selected:['选中日期','選択日','Selected date'],
 search:['搜名称、艺人或场地','公演名・出演者・会場を検索','Search shows, artists or venues'], active:['进行中','進行中','Active'], history:['历史','履歴','History'],
 waiting:['待开售','販売待ち','Awaiting sale'], applied:['已申请','申込済み','Entered'], won:['中选待付款','当選・支払い待ち','Won · payment due'], lost:['落选','落選','Not selected'], bought:['已购票','購入済み','Ticket purchased'], paid:['已付款','支払い済み','Paid'], door:['现场付款','当日支払い','Pay at venue'],
 sale:['先着开售','先着販売','First-come sale'], deadline:['抽选截止','抽選締切','Lottery deadline'], result:['查询抽选结果','抽選結果を確認','Check lottery result'], payment:['付款截止','支払い締切','Payment deadline'],
 urgent:['紧急提醒','最優先のリマインダー','Top reminder'], next:['接下来','このあと','Coming up'], todayShows:['今天的演出','今日の公演','Today’s shows'], noTask:['今天没有待办','今日のタスクはありません','Nothing to do today'], none:['暂无演出','公演はありません','No shows'],
 goPay:['去付款','支払いへ','Go to payment'], open:['打开链接','リンクを開く','Open link'], markPaid:['标记已付款','支払い済みにする','Mark paid'], markBought:['标记已购票','購入済みにする','Mark purchased'], markApplied:['标记已申请','申込済みにする','Mark entered'], markWon:['标记中选','当選を記録','Mark won'], markLost:['标记落选','落選を記録','Mark not selected'],
 overdue:['逾期','期限超過','Overdue'], status:['票务状态','チケット状況','Ticket status'], ticket:['票券图片','チケット画像','Ticket image'], photo:['普通图片','一般画像','Other image'], attachments:['附件','添付画像','Attachments'], upload:['添加图片','画像を追加','Add images'], showTicket:['出示票券','チケットを表示','Show ticket'], dynamic:['动态票请使用官方电子票。','動的なチケットは公式リンクをご利用ください。','Use the official e-ticket for dynamic tickets.'],
 settings:['设置与备份','設定とバックアップ','Settings & backup'], language:['界面语言','表示言語','Language'], backup:['导出备份','バックアップを書き出す','Export backup'], restore:['导入备份','バックアップを読み込む','Import backup'], replace:['导入备份会替换本浏览器内的现有记录，继续吗？','現在の記録をバックアップで置き換えますか？','Replace the records in this browser with the backup?'], imported:['备份已恢复','復元しました','Backup restored'], error:['操作失败，请检查文件格式或浏览器存储空间。','操作に失敗しました。形式や空き容量をご確認ください。','Could not complete the action. Check file format and available storage.'], local:['数据和原图只保存在当前浏览器。','記録と元画像はこのブラウザーのみに保存されます。','Records and original images stay in this browser.'],
 remove:['移除','削除','Remove'], prev:['上个月','前月','Previous month'], following:['下个月','翌月','Next month'], more:['其余提醒','他のリマインダー','More reminders'], fewer:['收起提醒','リマインダーを閉じる','Hide reminders'], endError:['结束时间不能早于演出开始。','終演日時は開演後にしてください。','Show end must be after the start.']
  ,saleRounds:['售票轮次','販売受付','Sales rounds'], defaultRound:['默认轮次','既定の受付','Default round'], addRound:['新增售票轮次','販売受付を追加','Add sales round'],
  editRound:['编辑轮次','受付を編集','Edit round'], roundName:['轮次名称','受付名','Round name'], method:['售票方式','販売方式','Sales method'],
  unspecified:['未指定','未指定','Unspecified'], lottery:['抽选','抽選','Lottery'], firstCome:['先着','先着','First-come'],
  lotteryStart:['抽选开始','抽選受付開始','Lottery opens'], openingSoon:['即将开放','まもなく受付開始','Opens soon'], canApply:['可申请','申込受付中','Open for entry'],
  pickupStart:['发券／取票开始','発券・引取開始','Ticket pickup opens'], pickupEnd:['取票截止','引取期限','Pickup deadline'], pickupUrl:['取票链接','引取リンク','Pickup link'],
  goPickup:['去取票','引取へ','Go to pickup'], markPicked:['标记已取票','引取済みにする','Mark picked up'], picked:['已取票','引取済み','Picked up'], undoPickup:['标记未取票','未引取に戻す','Mark not picked up'],
  notGoing:['不去了','参加しない','Not going'], resume:['恢复跟踪','追跡を再開','Resume tracking'], deleteLive:['删除 Live','ライブを削除','Delete Live'], confirmDelete:['删除这场 Live 和所有附件？此操作无法撤回。','ライブと添付画像を削除しますか？元に戻せません。','Delete this show and all its attachments? This cannot be undone.'],
  confirmImage:['移除这张图片？','この画像を削除しますか？','Remove this image?'], stopOther:['停止跟踪其余未申请轮次','他の未申込受付の追跡を停止','Stop tracking other unentered rounds'],
  resumeRound:['恢复轮次跟踪','受付の追跡を再開','Resume round'], paused:['已停止跟踪','追跡停止中','Tracking paused'], saveRound:['保存轮次','受付を保存','Save round'],
  orderError:['截止时间不能早于开始时间。','締切は開始日時以降にしてください。','The deadline cannot be before the start.']
  ,copyLive:['从已有 Live 复制','既存のライブからコピー','Copy from an existing Live'], chooseLive:['选择一场 Live','ライブを選択','Select a Live'],
  useLive:['填入基本信息','基本情報をコピー','Copy basic details'], copyHelp:['只填入名称、艺人和场地。日期、时段和票务信息不从原场复制。','公演名・出演者・会場のみコピーします。日時やチケット情報はコピーしません。','Copies only the name, artists and venue. Dates, times and ticket information are not copied.'],
  copiedLive:['已填入基本信息，保存后将新建一场 Live。','基本情報を入力しました。保存すると新しいライブが作成されます。','Basic details copied. Saving creates a new Live.'],
  addAppearance:['添加艺人出场时段','出演時間を追加','Add artist time slot'],
  admissionPerk:['入場特典','入場特典','Admission bonus'],
  stage:['艺人出演会场','出演会場','Artist stage'],
  inferredDate:['演出年份为推测，请核对。','公演年は推定です。ご確認ください。','Please verify the inferred show year.'],
  timetable:['タイテ 时间表','タイムテーブル','Timetable'],
  noTimetable:['还没有上传タイテ。','タイムテーブル画像はまだありません。','No timetable images yet.'],
  uploadTimetable:['上传タイテ图片','タイムテーブル画像を追加','Upload timetable images'],
  saleEnd:['售票截止','販売締切','Sale closes'], price:['票价说明','料金案内','Price details'],
  artist:['艺人','出演者','Artist'], artistSchedule:['艺人安排','出演スケジュール','Artist schedule'],
  appearanceTime:['出演时段','出演時間','Performance slot'], meetTime:['特典会时段','特典会時間','Meet-and-greet slot'],
  saleLinkText:['待补全的链接原文','要確認のリンク原文','Unverified link text'],
  salePeriodText:['待确认的销售期间','要確認の販売期間','Unconfirmed sale period'],
  inferredYear:['售票年份按演出日期推断，请核对。','販売期間の年は公演日から補っています。ご確認ください。','Sale years were inferred from the show date. Please verify.'],
  checkPartialLink:['链接不完整或未分类，已保留原文，请补填。','不完全または分類できないリンクです。原文を残しました。','A link is incomplete or unclassified. Review the saved original.'],
  checkPeriod:['无法确认销售起止，已保留原文。','販売期間を確定できないため、原文を残しました。','The sale period could not be confirmed. The original was kept.'],
  announcementFilled:['已填写，请核对后保存。','入力しました。確認して保存してください。','Fields filled. Review before saving.'],
  doors:['开场（入场）','開場時刻','Doors open'],
  pasteAnnouncement:['粘贴公告','告知文を貼り付ける','Paste announcement'],
  pasteIntro:['自动识别日期、会场、售票时间及推し标签。','日程・会場・発売日時・推しタグを自動認識します。','Detect dates, venues, ticket sales and artist tags.'],
  pasteExample:['2027年2月16日\n『公演名』\n会場：○○\n#VVSiS #ビビシス','2027年2月16日\n『公演名』\n会場：○○\n#VVSiS #ビビシス','2027/2/16\nShow title\nVenue: ○○\n#VVSiS #ビビシス'],
  detectedTags:['识别到推し标签：','認識した推しタグ：','Detected artist tags:'],
  noDetectedTags:['未识别到推し，请手动添加。','推しを認識できませんでした。手動で追加してください。','No artist detected. Add one manually.'],
  artistTagsEdit:['推し标签（每行一个，可编辑）','推しタグ（1行に1組・編集可）','Artist tags (one per line, editable)'],
  tagScheduleHint:['有出演安排的艺人会自动保留标签；请先修改对应的出演安排。','出演スケジュールがある出演者のタグは残ります。先に出演スケジュールを編集してください。','Artists with a schedule retain their tag. Edit the corresponding schedule first.'],
  pasteHint:['粘贴完整公告（包含 hashtag）。内置组合和你保存过的艺人都会参与识别，确认后再保存。','ハッシュタグを含む告知文を貼り付けてください。内蔵・登録済みの出演者を認識し、確認して保存できます。','Paste complete announcements with hashtags. Built-in and previously saved artists are recognized; review before saving.'],
  announcementText:['公告原文','告知文','Announcement text'],
  previewShows:['一键填写','読み取って入力','Auto-fill from text'],
  showsFound:['识别到 {n} 场，请核对后保存。','{n} 件読み取りました。確認して保存してください。','Found {n} show(s). Review before saving.'],
  noShowsFound:['没有识别到场次，请检查日期和演出名称。','公演を読み取れませんでした。日付と公演名をご確認ください。','No shows found. Check the date and show name.'],
  includeShow:['加入这场','この公演を追加','Add this show'],
  duplicateShow:['可能重复，默认不选。','重複の可能性があるため、初期状態では選択していません。','Possible duplicate. Not selected by default.'],
  checkDate:['请确认演出日期。','公演日を確認してください。','Check the show date.'],
  checkWebLink:['请输入有效的 HTTPS 或 HTTP 链接。','有効な HTTPS または HTTP のリンクを入力してください。','Enter a valid HTTP or HTTPS link.'],
  doorsBeforeShow:['入场时间不能晚于开演时间。','開場時刻は開演時刻以前にしてください。','Doors cannot open after the show starts.'],
  noSelectedShows:['请先勾选要添加的场次。','追加する公演を選んでください。','Select at least one show.'],
  saveSelectedShows:['加入选中的 Live','選んだライブを追加','Add selected Lives'],
  showsSaved:['已添加 {n} 场 Live。','{n} 件のライブを追加しました。','Added {n} show(s).']
};
export const locales = ['zh-CN','ja-JP','en'];
export const translator = lang => key => words[key]?.[Math.max(0,locales.indexOf(lang))] ?? key;

// Respect the saved explicit choice; otherwise match only supported device languages.
export function resolveLocale(saved, preferred = []) {
  if (locales.includes(saved)) return saved;
  for (const candidate of preferred || []) {
    const tag=String(candidate).toLowerCase();
    const exact=locales.find(locale=>locale.toLowerCase()===tag);
    if (exact) return exact;
    const primary=tag.split('-')[0];
    const match=locales.find(locale=>locale.toLowerCase().split('-')[0]===primary);
    if (match) return match;
  }
  return locales[0];
}
