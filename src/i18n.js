const words = {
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
  copiedLive:['已填入基本信息，保存后将新建一场 Live。','基本情報を入力しました。保存すると新しいライブが作成されます。','Basic details copied. Saving creates a new Live.']
};
export const locales = ['zh-CN','ja-JP','en'];
export const translator = lang => key => words[key]?.[Math.max(0,locales.indexOf(lang))] ?? key;
