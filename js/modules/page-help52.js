import { ctx } from '../state.js';
import { esc, tr } from '../utils/helpers.js';

// Help belongs to the visible page, including the selected composer tab.
// Keep this data independent of app.js so help can refresh without rebuilding the shell.
const pageHelpContent52 = {
  home: {
    title: ['首页', 'Home'],
    sections: [
      ['梦想院校', 'Dream universities', '先在“目标院校与地图”收藏学校，再选择首页主要展示院校。点击右侧的小院校卡片，即可把它切换到主位置；原来的主院校会回到侧边。', 'Favorite universities in Universities & map, then choose your featured university. Click a smaller university card to bring it to the main position; the previous one moves to the side.'],
      ['每天的起点', 'Your daily starting point', '点击每日一句可阅读原文并安排本周七句。多事件倒计时可以在学习规划中设置；有未完成练习时，可以从首页继续答题。', 'Open the daily quote to read its source or arrange seven quotes for this week. Manage countdowns in Study plan. Unfinished practice can be resumed from Home.'],
      ['保存记录', 'Keep your records', '修改后请点击菜单底部“保存进度”，或按 Ctrl / ⌘ + S。外部备份请前往设置的“导入与导出”，分别选择个人资料、学习数据和附件。', 'Click Save progress or press Ctrl / Command + S after editing. Use Settings > Import & export for separate personal, learning and attachment backups.']
    ]
  },
  planning60:{title:['学习规划','Study plan'],sections:[
    ['规划阶段','Plan stages','先建总目标，再设定阶段、完成条件和阶段目标。目标可统计已完成任务、实际答题或专注时间。','Create a plan, a stage and measurable objectives. Choose tasks, submitted answers, focus time or manual progress.'],
    ['主倒计时','Main countdown','为阶段添加重要日期，选择一个显示在首页。到期事件仍可在历史中查看。','Add milestones to a stage and choose one for Home. Past milestones remain in history.']
  ]},
  tasks60:{title:['每日任务','Daily tasks'],sections:[['任务详情','Task details','快速添加后打开详情，可设定周期、优先级、备注和关联目标。勾选只改变当天的实例。','Open a task to set recurrence, priority, notes and a linked goal. Checking a recurring task completes that occurrence.']]},
  focus60:{title:['专注计时','Focus timer'],sections:[['记录时长','Record time','开始前可选任务。暂停不累计时间，提前结束记录实际时长，任务仍可手动勾选。','Choose an optional task before starting. Pauses are excluded. Ending early records elapsed time.']]},
  training60:{title:['专项训练','Targeted practice'],sections:[['组卷与成绩','Practice and results','选择训练范围并交卷查看统计。可把实际答题数或正确率关联阶段目标。','Choose a question pool and submit your answers. Link question counts or accuracy to a stage objective.']]},
  safety60:{title:['数据与存储','Data and storage'],sections:[['恢复','Restore','选择已有目录或完整 JSON，先比较差异再确认写入。开始前请保存工作区编辑。','Select a folder or complete JSON file, review differences and confirm recovery. Save workspace edits first.']]},
  quiz: {
    title: ['练习中心', 'Practice center'],
    sections: [
      ['开始一组练习', 'Start a practice group', '选择题库、练习方式与题数，按需开启倒计时。错题和收藏模式从对应题目中抽取。通过练习中心的题库管理导入自定义题库。', 'Choose a bank, mode and question count, with an optional countdown. Mistakes and favorites modes draw from those marked questions. Import custom banks under Question banks in Practice center.'],
      ['暂存与提交', 'Drafts and submission', '答题过程会暂存到本机，可以稍后继续。整组提交后才生成正式成绩并计入练习数据看板；查看解析后可以收藏题目，便于复练。', 'Answers are saved locally so you can continue later. Only submitting a whole group creates a result in Practice data. Mark questions as favorites while reviewing explanations to revisit them later.']
    ]
  },
  explore: {
    title: ['学习中心', 'Learning center'],
    sections: [
      ['选择学习方式', 'Choose an activity', '在练习中心答题，在学习规划中管理阶段、待办、专注和学习日历。阅读中心收录典籍与阅读进度，自我介绍汇总用于整理和朗读文稿。', 'Open Practice center for questions. Use Study plan for stages, tasks, focus and the calendar. Open Reading center for classics and reading progress, or Self introductions to manage and rehearse scripts.'],
      ['补充学习资料', 'Add learning material', '练习中心提供题库导入，设置中的学习与资源提供典籍导入和资源更新。已安装的资源可离线使用。', 'Import question banks from Practice center. Use Learning and resources in Settings to import classics and update resources. Installed resources remain available offline.']
    ]
  },
  reading: {
    title: ['阅读中心', 'Reading center'],
    sections: [
      ['打开典籍', 'Open a classic', '选择书目进入阅读页，可按篇目筛选或搜索原文与简释。显示“学习资料待收录”的入口需要先安装相应内容。', 'Choose a book to read, then filter by chapter or search its text and explanations. An entry marked as awaiting material needs its resource installed first.'],
      ['记下阅读进度', 'Record your reading', '典籍阅读页用于查阅资料；想记录自己读到哪一章，请进入“每日阅读进度”。新典籍可在设置中导入。', 'The reader displays source material. Use Reading progress to record the chapters you have read. Import new classics in Settings.']
    ]
  },
  classic: {
    title: ['典籍阅读', 'Classic reader'],
    sections: [
      ['查找与阅读', 'Find and read', '在搜索框输入原文、简释或篇目关键词，也可通过“选择篇目”缩小范围。清空搜索并选择全部篇目，即可恢复整本内容。', 'Search for words in the text, explanations or chapter names, or choose a chapter to narrow the list. Clear the search and select all chapters to restore the full book.'],
      ['底本与进度', 'Source and progress', '“底本说明与校勘重点”中可查看来源说明并下载原资料。阅读内容可离线使用。在“阅读进度”保存自己的章节进度和阅读小记。', 'Source and editorial notes explain the edition and offer the original material for download. Reading works offline. Save your own chapter progress and notes in Reading progress.']
    ]
  },
  'reading-progress': {
    title: ['阅读进度', 'Reading progress'],
    sections: [
      ['按章节记录', 'Record chapters', '点击“新增阅读记录”，填写日期、书名、作者、语言和章节。版本、页码范围和阅读小记选填。', 'Choose New reading entry and enter a date, title, author, language and chapter. Edition, page range and notes are optional.'],
      ['按书查看记录', 'Browse entries by book', '书目按最近录入排列。打开一本书并展开章节，即可查看小记或编辑该条记录。', 'Books with recent entries appear first. Open a book and expand a chapter to read the note or edit the entry.'],
      ['整理简历阅读经历', 'Create a resume reading experience', '在书目详情可前往阅读经历，手动选择书目并复制书目信息和小记。整理后的简历用经历和原阅读记录可分别修改。', 'From the book detail, open Reading experiences and choose a book to copy its details and notes. Edit the resume experience and the original reading entries independently.']
    ]
  },
  calendar: {
    title: ['学习日历', 'Learning calendar'],
    sections: [
      ['查看历史', 'Review history', '选择日期查看以前保存的状态。每日待办在「每日任务」中勾选；首页主倒计时在「学习规划」中设置。', 'Choose a date to view an earlier reflection. Complete tasks in Daily tasks and choose the Home countdown in Study plan.']
    ]
  },
  'self-introductions': {
    title: ['自我介绍汇总', 'Self introductions'],
    sections: [
      ['保存多个版本', 'Keep multiple versions', '新增版本时填写语言、时长和正文，版本名称与备注选填。时长可填分钟和秒，点击“换算分秒”可将 90 秒换算为 1 分 30 秒。正文旁显示中文字数或英文词数，不含标点。', 'Enter language, duration and script for each version; its name and notes are optional. Enter minutes and seconds, then normalize, for example, 90 seconds to 1 minute 30 seconds. The script shows Chinese character or English word counts, excluding punctuation.'],
      ['朗读复习与计时', 'Rehearse with a timer', '打开版本查看正文并调整字号。计时支持开始、暂停与重置，倒计时到零后继续记录超时。切换页面后仍会计时，刷新页面会重置。复制和删除在“更多操作”中。', 'Open a version to read the script and adjust its text size. Start, pause or reset the timer. It counts overtime after zero, keeps running across pages and resets on reload. Copy and delete are in More actions.'],
      ['用于个人陈述', 'Use it in a personal statement', '在“个人陈述”点击“从自我介绍导入”，可从全部版本中手动选择并复制正文。复制后两处内容可分别修改。', 'Use Import from introduction in Personal statement to select any version and copy its script. The copied text and original can then be edited independently.']
    ]
  },
  profile: {
    title: ['个人基本信息', 'Basic information'],
    sections: [
      ['建立个人档案', 'Build your profile', '填写姓名、学校、联系方式与目标专业等信息，并按需上传个人照片。照片保留原图，可调整裁剪位置以适应导出。', 'Enter your name, school, contact details and target major, and optionally add a portrait. The source image is retained, with crop positioning available for exports.'],
      ['控制导出字段', 'Choose exported fields', '这里的资料由各份文档共用。需要隐藏某些联系方式或字段时，到“编排与导出”的内容选择中调整对应文档版本。', 'Your documents share this profile. To hide contact details or other fields, adjust the relevant version in Compose & export → Content.']
    ]
  },
  education: {
    title: ['教育经历', 'Education'],
    sections: [
      ['按阶段录入', 'Record each stage', '为学校或培训经历填写起止时间、地点及学习内容。可以继续添加教育记录，尽量统一日期写法，方便阅读。', 'Record each school or training experience with its dates, location and study details. Add further entries as needed and use consistent date formatting.'],
      ['整理呈现', 'Prepare for documents', '原始教育经历保存在这里，是否呈现及导出时的模块顺序可在“编排与导出”中按文档版本调整。', 'Your education entries stay here. Choose whether to include them and set their module order for each version in Compose & export.']
    ]
  },
  statement: {
    title: ['个人陈述', 'Personal statement'],
    sections: [
      ['按语种撰写', 'Write in each language', '分别填写中文、英文个人陈述。小语种陈述为选填，先填写语种名称，再输入正文；个人特长与兴趣也可在这里补充。', 'Write Chinese and English statements in their respective fields. The additional-language statement is optional: enter its language and script. You can also record skills and interests here.'],
      ['从自我介绍导入', 'Import an introduction', '在对应区域点击“从自我介绍导入”，手动选择任意已保存的版本，系统会复制相同正文。不会根据语言名称自动筛选；填入后可继续修改。', 'Use Import from introduction in the relevant section and choose any saved version to copy its script. Versions are not filtered by language names. You can edit the copied text afterward.']
    ]
  },
  academics: {
    title: ['语言能力', 'Languages'],
    sections: [['语言与证书', 'Languages and certificates', '逐条填写学习经历或证书，点击“收录记录”。已收录的项目可以单独编辑或移除。考试成绩请到“成绩录入”页面。', 'Enter learning experience or a certificate and select Save record. Edit or remove individual entries from the list. Use Examination results for scores.']]
  },
  scores: {
    title: ['成绩录入', 'Examination results'],
    sections: [['两种成绩用途', 'Two score purposes', '常规考试会用于成绩看板，也可加入简历。“仅展示成绩”可自由填写考试、项目、分数与班级和年级排名，只用于简历。', 'Regular exams feed the dashboard and resumes. Display-only scores allow custom exams, items, scores and class/grade ranks for resumes only.'], ['选择简历内容', 'Select resume content', '收录成绩后，在简历版本中从底稿补入或创建新版本，再勾选需要的成绩。旧版本保留原有内容。', 'After recording scores, add them from the master data to a resume or create a new version, then select the required scores. Existing versions keep their original content.']]
  },
  'my-resumes': {
    title: ['我的简历', 'My uploaded resumes'],
    sections: [['保存最终版本', 'Keep final resumes', '上传自己美化后的最终简历，可按文件夹分类、重命名并再次下载。此处存放上传文件，简历编辑版本仍在简历管理中心。', 'Upload your final polished resumes, organize them in folders, rename and download them. Editable resume versions remain in the Resume manager.']]
  },
  awards: {
    title: ['荣誉录入', 'Honors & awards'],
    sections: [
      ['收录一项荣誉', 'Save an award', '填写名称、获奖级别、时间与颁发单位，并补充自己的收获。可上传照片与附件，完成后点击收录；右侧列表可以编辑已有记录。', 'Enter the title, level, date and awarding body, plus your reflections. Add photos or attachments, then save the entry. Edit saved entries from the list.'],
      ['从素材到成稿', 'Prepare your materials', '优先级和类别帮助后续筛选。到“荣誉整理”调整呈现顺序，再在编排与导出中选择需要展示的荣誉。', 'Priority and category help with selection. Use Organize awards to arrange the entries, then choose which to include in Compose & export.']
    ]
  },
  experiences: {
    title: ['个人经历录入', 'Experience'],
    sections: [
      ['记下行动与成果', 'Record actions and outcomes', '为每段经历填写名称、角色、时间与具体行动，补充成果和收获。照片与附件可一并收录；保存后从列表继续编辑。', 'For each experience, record its title, your role, dates, actions, outcomes and reflections. Include photos or attachments and edit saved entries from the list.'],
      ['整理经历', 'Arrange experiences', '类别和优先级用于归纳素材。需要调整经历顺序时，到“经历整理”；导出是否包含某条经历由各文档版本分别设置。', 'Use category and priority to organize material. Change its order in Organize experience. Each document version independently chooses which entries to include.']
    ]
  },
  practices: {
    title: ['社会实践录入', 'Social practice'],
    sections: [
      ['记录实践过程', 'Describe your practice', '填写实践名称、组织、时间、承担角色和具体成果，再补充自己的思考。保存后可继续编辑，并上传活动照片或证明附件。', 'Record the activity, organization, dates, your role and concrete outcomes, followed by reflections. Saved entries can be edited and illustrated with photos or supporting files.'],
      ['安排呈现顺序', 'Set the presentation order', '进入“社会实践整理”按需要排序；到编排与导出选择要呈现的实践记录和字段。', 'Arrange entries in Organize practice, then choose the records and fields to include in Compose & export.']
    ]
  },
  'sort-awards': {
    title: ['荣誉整理', 'Organize awards'],
    sections: [
      ['选择整理方式', 'Choose an organization mode', '按级别或自定义方式查看荣誉，拖动记录调整可用的顺序与分组。需要修改荣誉内容时，回到“荣誉录入”。', 'View awards by level or custom order, then drag records to adjust the available order and groups. Edit their content in Honors & awards.'],
      ['用于导出', 'Use the organized entries', '整理帮助建立清晰的素材顺序。具体文档中的模块顺序和内容勾选仍可在“编排与导出”中单独调整。', 'Organization gives your source material a clear order. Each document can still have its own module order and content selection in Compose & export.']
    ]
  },
  'sort-experiences': {
    title: ['经历整理', 'Organize experience'],
    sections: [
      ['整理已有经历', 'Arrange saved experiences', '选择类别或自定义排序方式，拖动记录调整经历顺序或分组。记录正文在“个人经历录入”中修改。', 'Choose category or custom ordering, then drag records to adjust their order or grouping. Edit the text in Experience.'],
      ['检查重点', 'Review your emphasis', '把最能体现能力的经历放在前面，再到编排与导出为不同申请准备各自的内容版本。', 'Bring the most relevant experiences forward, then prepare separate content selections for different applications in Compose & export.']
    ]
  },
  'sort-practices': {
    title: ['社会实践整理', 'Organize practice'],
    sections: [
      ['安排实践记录', 'Arrange practice entries', '选择当前需要的整理方式，拖动已有实践调整顺序与分组。这里使用已收录记录，新增或修改正文请到“社会实践录入”。', 'Choose an organization mode and drag saved practice entries to adjust their order and groups. Add entries or edit their text in Social practice.'],
      ['选入文档', 'Include entries in a document', '整理完成后，在“编排与导出”中勾选需要呈现的实践及其字段，并检查最终预览。', 'Select the practice entries and fields you need in Compose & export, then inspect the final preview.']
    ]
  },
  learning: {
    title: ['阅读与学习记录', 'Reading & learning'],
    sections: [
      ['两种录入方式', 'Two ways to create an entry', '选择“自己撰写”从头记录阅读经历，或选择“从每日进度整合”并选书。填入书目信息会带入书名、作者和语言，阅读日期默认今天且可更改。', 'Write from scratch or choose Combine daily progress and select a book. Fill book details copies its title, author and language. The reading date defaults to today and remains editable.'],
      ['合并阅读小记', 'Combine reading notes', '“一键合并全部小记”会把该书全部已保存的小记整理进阅读心得。请先确认是否保留当前手写内容；填入后可以继续增删、修改，最后收录这段阅读经历。', 'Combine all reading notes gathers the selected book’s saved notes into its reflection. Check any existing handwritten text before replacing it. Edit the combined reflection and save the reading experience.'],
      ['其他学习内容', 'Other study records', '下方可单独保存书单、学习计划与其他学习记录。需要记录每天读到的章节，使用“每日阅读进度”。', 'Keep book lists, study plans and other notes in the separate fields below. Use Reading progress to track the chapters read each day.']
    ]
  },
  achievements: {
    title: ['个人成果', 'Projects & work'],
    sections: [
      ['说明一项成果', 'Describe your work', '录入作品或研究名称、时间、个人角色、过程方法与实际成果。补充图片、附件和反思，让成果有可查阅的依据。', 'Record the title, date, your role, methods and outcomes of a project or work. Add images, files and reflections to support it.'],
      ['整理到文档', 'Include your work in documents', '保存后可在列表编辑，导出时到“编排与导出”选择所需成果，并按目标调整字段与呈现顺序。', 'Edit saved entries from the list. In Compose & export, select the relevant work and adjust fields and order for the intended document.']
    ]
  },
  custom: {
    title: ['自定义图文', 'Custom content'],
    sections: [
      ['增加自定义模块', 'Add a custom block', '为系统预设模块之外的内容添加标题、正文与图片，并选择适合的图文布局。每个模块都可独立编辑。', 'Add titles, text and images for content beyond the preset modules, then choose a suitable layout. Each block can be edited independently.'],
      ['安排导出位置', 'Place it in your document', '自定义模块保存后，到“编排与导出”选择是否呈现，并在模块顺序中调整位置。建议预览检查长正文与图片的分页。', 'Choose whether to include custom blocks in Compose & export, then set their positions in Order. Check the preview for page breaks around long text and images.']
    ]
  },
  dashboard: {
    title: ['资料与成绩看板', 'Materials & results'],
    sections: [
      ['比较成绩曲线', 'Compare examination results', '第一个菜单选择总分或具体科目，第二个菜单选择实际得分、得分率或排名。勾选要比较的考试；满分不同时优先看得分率，排名越小代表名次越靠前。', 'Choose total score or a subject in the first menu, then actual score, score rate or rank in the second. Select the exams to compare. Use score rate when full marks differ; a smaller rank means a higher position.'],
      ['为什么权重不用合计 100？', 'Why do weights not have to total 100?', '权重表示相对占比，系统会除以权重合计后再计算，不会把“分数 × 权重”直接相加。因此 20:30:50、2:3:5 与 0.2:0.3:0.5 完全等价，合计不必为 100。', 'Weights express relative proportions. The calculation divides by their sum rather than simply adding score × weight. Therefore 20:30:50, 2:3:5 and 0.2:0.3:0.5 are equivalent, and the sum need not be 100.'],
      ['计算公式与例子', 'Formula and example', '加权总分 = Σ（每次总分 × 对应权重）÷ Σ（权重）。例如三次成绩为 80、90、100，权重为 2、3、5，结果为（80×2 + 90×3 + 100×5）÷10 = 93。权重不得为负且合计必须大于 0；权重为 0 的考试不参与计算。', 'Weighted total = Σ(score × weight) ÷ Σ(weight). For scores 80, 90 and 100 with weights 2, 3 and 5: (80×2 + 90×3 + 100×5) ÷ 10 = 93. Weights must be nonnegative and their sum must be positive. Exams with zero weight are excluded.'],
      ['名次的参考范围', 'Interpreting weighted rank', '个人加权平均名次用相同公式，将分数替换为名次。它不是重新计算的真实年级排名，仅供参考，可能存在较大误差，因为参考人数、排名范围与考试难度可能不同。加权总分直接使用录入分数，满分不同请结合得分率判断；缺少有效分数或名次时，对应结果暂不计算。', 'Personal weighted average rank uses the same formula with ranks in place of scores. It is not a recalculated cohort ranking and is for reference only, with potentially substantial error from differing cohort sizes, ranking groups and exam difficulty. Weighted scores use recorded scores directly; consider score rates when full marks differ. A result is unavailable if its required scores or ranks are missing.']
    ]
  },
  'practice-dashboard': {
    title: ['练习数据', 'Practice data'],
    sections: [
      ['统计范围与时间', 'Scope and time range', '练习数据已整合学习统计。选择最近7天、最近30天或全部时间，只统计已交卷记录，未提交草稿不计入。待复习与收藏反映当前状态，不随时间范围改变。', 'Practice data includes learning statistics. Choose the last 7 days, last 30 days or all time. Only submitted groups count; drafts are excluded. Review and favorites show their current state regardless of the date range.'],
      ['题次与不同题目', 'Attempts and distinct questions', '作答题次累计每一次练习，重复作答也计入；不同题目按题包与永久题目ID去重。同一道题练习三次计3题次、1道不同题目。总体正确率按正确题次除以作答题次计算，历史成绩保留当时的评分依据。', 'Attempts count each answer, including repeats. Distinct questions are deduplicated by pack and permanent question ID: practicing one question three times gives three attempts and one distinct question. Accuracy is correct attempts divided by all attempts; historical scores keep their original grading basis.'],
      ['安排复练', 'Plan a review', '查看题库、题包与分类表现、当前待复习及收藏数量，回到练习中心选择错题或收藏模式巩固薄弱部分。', 'Review performance by bank, pack and category, plus current review and favorite counts. Return to Practice center to revise mistakes or favorites.']
    ]
  },

  images: {
    title: ['图片管理', 'Images'],
    sections: [
      ['集中查找图片', 'Find your images', '各处上传的图片会集中收在这里，可搜索、查看使用位置并管理素材。记录里的图片可以关联到同一份素材。', 'Images uploaded throughout the app are collected here. Search them, inspect their usage and manage the materials. Multiple records can link to one image.'],
      ['区分解除关联与删除', 'Unlinking and deletion', '在记录中移除图片只解除该处关联。在图片管理中删除会要求确认，并解除全部使用位置；重要原图请随完整备份或个人资料包留存。', 'Removing an image from a record only unlinks it there. Deleting it in Images asks for confirmation and removes all links. Keep important originals in a complete backup or personal archive.']
    ]
  },
  files: {
    title: ['文件管理', 'Files'],
    sections: [
      ['管理附件', 'Manage attachments', '上传的证明、文档等附件集中保存在文件管理，可搜索并查看它们关联的记录。需要使用时可从资料中选择附件。', 'Supporting documents and other uploaded files are collected here. Search them and inspect their linked records. Choose existing materials when attaching a file.'],
      ['删除前确认用途', 'Check usage before deleting', '从一条记录移除附件只解除关联；在文件管理中删除会同时解除全部关联。完整 JSON 备份与个人资料包都可保留附件。', 'Removing an attachment from one record only unlinks it. Deleting it in Files removes all its links. Complete JSON backups and personal archives can preserve attachments.']
    ]
  },
  outputs: {
    title: ['导出内容管理', 'Exported documents'],
    sections: [
      ['查找已导出成果', 'Find previous exports', '这里保存已生成的文档，可再次下载或删除。需要修改正文与版式时，回到资料录入或“编排与导出”，再生成一份新文件。', 'Find generated documents here and download or delete them. To change content or layout, edit the source records or Compose & export settings, then generate a new file.'],
      ['保留可恢复资料', 'Keep editable records', '导出的 PDF、图片等用于阅读与提交；想继续编辑完整工作进度，请另存完整 JSON 备份。', 'Exported PDFs and images are for reading and submission. Save a complete JSON backup to retain the editable workspace.']
    ]
  },
  archive: {
    title: ['个人资料打包', 'Download all materials'],
    sections: [
      ['完整带走素材', 'Take your materials with you', '按需要选择图片、附件、已导出文档及完整进度备份，打包下载为 ZIP。原图按原比例保留。', 'Choose images, attachments, exported documents and the complete progress backup to download in a ZIP. Original images retain their aspect ratios.'],
      ['恢复工作进度', 'Restore your workspace', 'ZIP 便于整理和留档；恢复完整工作进度时，使用包内的完整 JSON 备份，并通过启动页或设置载入。', 'The ZIP is useful for organization and archiving. To restore the editable workspace, load its complete JSON backup from the startup screen or Settings.']
    ]
  },
  schools: {
    title: ['目标院校与地图', 'Universities & map'],
    sections: [
      ['查找与收藏院校', 'Find and favorite universities', '通过地图、地区筛选或搜索查找学校，点击院校查看详情。将感兴趣的院校设为梦想院校，可集中筛选和在首页展示。', 'Use the map, region filter or search to find a university, then open its details. Favorite dream universities to filter them together and display them on Home.'],
      ['选择首页主院校', 'Choose your featured university', '首页保留一个主要展示院校，其他梦想院校以侧边小卡片展示。点击小卡片即可切换主要展示学校。招生与考试信息请以院校正式通知为准。', 'Home highlights one featured university and shows other dream universities as smaller cards. Click a smaller card to feature it. Follow official university notices for admissions and exam information.']
    ]
  },
  school: {
    title: ['院校详情', 'University details'],
    sections: [
      ['查看院校资料', 'Read university information', '查看校名、地区、简介与招生链接，可将学校加入或移出梦想院校。加入后可在首页作为主要或侧边院校展示。', 'Review the university’s name, region, introduction and admissions links, and add or remove it from your dream universities. Favorites can be displayed as the featured or side universities on Home.'],
      ['核对考试安排', 'Verify examinations', '本页的考核资料用于准备时参考，请核对院校官网最新通知。自己的考试时间和地点可以在“考试信息”的日历中手动添加。', 'Assessment information here is a preparation reference. Check the latest official university notices. Add your own exam dates and locations in Examination calendar.']
    ]
  },
  'exam-calendar': {
    title: ['考试信息', 'Examination calendar'],
    sections: [
      ['在日期上添加考试', 'Add an exam on a date', '点击任意一天，即使当天没有安排也可以选择“添加考试”。在弹窗中选择院校、考试类型与日期，地点选填；保存后可再编辑或删除。', 'Choose any date, including a day with no events, then Add exam. Select the university, exam type and date in the dialog; the location is optional. Saved arrangements can be edited or deleted.'],
      ['查看与留存安排', 'Review and keep arrangements', '同日同校的不同考试安排会归在一起。手动安排随本地记录与完整备份保存，也可以在设置中导入考试日程；最终以院校正式通知为准。', 'Different events for the same university on one day are grouped together. Manual arrangements are saved in your local records and complete backups. Import schedules in Settings and follow official university notices.']
    ]
  },
  'daily-quote': {
    title: ['每日一句', 'Daily quote'],
    sections: [
      ['安排本周七句', 'Arrange seven quotes', '点击“自定义每日一句”，选择书目或句库，搜索并勾选恰好七句，再拖动右侧句子调整周一至周日的顺序。保存后按当天星期显示。', 'Choose Customize this week’s quotes, select a book or library, then search and select exactly seven quotes. Drag the selected quotes to arrange Monday through Sunday. Save to show the quote for each weekday.'],
      ['默认滚动与原文', 'Rotation and source text', '本周安排只在当前自然周生效，下周恢复默认顺序；也可以手动恢复默认滚动。带原文关联的句子可以打开对应典籍段落。', 'A custom plan applies only to the current calendar week; default rotation resumes next week. You can also restore default rotation manually. Linked quotes can open their original classic passage.']
    ]
  },
  settings: {
    title: ['设置', 'Settings'],
    sections: [
      ['外观与资源', 'Appearance and resources', '选择浅色或深色主题及界面语言。学习与资源提供资源更新和学习偏好，新增题库与导入题包从练习中心的题库管理进入。', 'Choose Light or Dark and your interface language. Learning and resources provides updates and study preferences. Create question banks and import packs through Practice center.'],
      ['保存与恢复', 'Save and restore', '“保存进度”写入当前浏览器的本地数据库，不生成下载文件。设置中的“导入与导出”提供分项备份，并兼容旧版完整 JSON。', 'Save progress writes to this browser without generating a file. Settings > Import & export provides separate backups and accepts legacy complete JSON files.'],
      ['缓存与本地数据', 'Cache and local records', '“清除程序缓存”清理离线程序资源，与“清除本地数据”分开；清除前请先手动保存。清除本地数据会移除个人资料和学习记录，操作前请核对提示。', 'Clear application cache removes offline program resources and is separate from Clear local data. Save a file before clearing. Clearing local data removes personal and study records; read the confirmation first.'],
      ['获取更新', 'Get updates', '点击“检查应用新版本”，发现更新后使用“保存并更新应用”。已安装的题库资源可单独通过“在线获取最新版资源”更新。', 'Choose Check for app updates, then Save & update app when an update is available. Installed bank resources can be updated separately with Get latest resources online.']
    ]
  }
};

const studioHelpContent52 = {
  content: {
    title: ['编排与导出 · 内容选择', 'Compose & export · Content'],
    sections: [
      ['选择当前版本内容', 'Select content for this version', '先选择文档版本与成果类型，再勾选要呈现的模块、记录和字段。每份文档版本独立保存自己的内容选择，源资料仍可供其他版本使用。', 'Choose a document version and purpose, then select its modules, records and fields. Each version keeps its own selection, while source records remain available to other versions.'],
      ['逐步完成成稿', 'Build your document', '按排版、照片、模块顺序与导出前检查逐步调整，随时打开当前预览。需要不同申请版本时，可复制当前版本后继续修改。', 'Continue through Layout, Photos, Order and Check, opening the preview as needed. Duplicate a version to prepare a different application.']
    ]
  },
  style: {
    title: ['编排与导出 · 排版', 'Compose & export · Layout'],
    sections: [
      ['调整纸张与文字', 'Set the page and text', '设置纸张、页边距、字体与字号。紧凑、标准、舒展三个档位可以拖动切换，再按需要微调现有的自定义设置。', 'Set paper, margins, font and text size. Drag between Compact, Standard and Spacious, then refine the available custom settings.'],
      ['设置文档配色', 'Set document colors', '分割线、纸张背景、标题文字颜色可以分别调整，也可上传背景图片；标题颜色独立于正文，默认均为黑色。打开当前预览检查对比度和分页效果。', 'Set divider, paper background and heading colors separately, or upload a background image. Headings have an independent color; both headings and body text default to black. Check contrast and page breaks in the preview.']
    ]
  },
  media: {
    title: ['编排与导出 · 照片', 'Compose & export · Photos'],
    sections: [
      ['挑选文档照片', 'Choose document photos', '按当前文档需要选择个人照片和记录配图，并调整照片样式与可用的裁剪设置。上传素材仍集中保存在图片管理。', 'Select the portrait and record images needed for this document, with the available photo styles and crop controls. Uploaded images remain in Images.'],
      ['检查图片呈现', 'Inspect image placement', '图片选择按文档版本保存。打开预览检查裁剪、尺寸与分页，原始图片不会因版式调整而被裁掉。', 'Photo choices belong to the document version. Inspect crops, sizes and page breaks in the preview. Layout adjustments retain the original image.']
    ]
  },
  order: {
    title: ['编排与导出 · 模块顺序', 'Compose & export · Order'],
    sections: [
      ['调整阅读顺序', 'Set the reading order', '拖动模块改变当前文档的先后顺序，把最重要的信息放在前面。可用按钮或键盘操作完成同样的调整。', 'Drag modules into the desired order for this document, putting the most relevant information first. Available buttons or keyboard controls provide the same adjustments.'],
      ['预览整体结构', 'Review the structure', '顺序修改独立保存在当前文档版本中。调整后查看预览，确认标题、内容衔接和分页是否合适。', 'The order is saved separately for the current version. Check the preview for heading flow, transitions between content and page breaks.']
    ]
  },
  check: {
    title: ['编排与导出 · 导出前检查', 'Compose & export · Check'],
    sections: [
      ['核对导出内容', 'Review before export', '查看缺项、重复记录与其他检查提示。需要补充内容时回到对应录入页，调整后再预览。', 'Review missing fields, repeated records and other checks. Return to the relevant entry page to complete information, then preview again.'],
      ['人工检查', 'Inspect the document', '自动检查帮助定位常见问题，仍需核对姓名、日期、成绩、目标院校和实际分页。确认内容与当前申请要求相符后再导出。', 'Checks identify common issues; also inspect names, dates, scores, target university and pagination. Confirm the document matches the application requirements before exporting.']
    ]
  },
  files: {
    title: ['编排与导出 · 导出文件', 'Compose & export · Export'],
    sections: [
      ['预览与下载', 'Preview and download', '检查分页预览与导出文件名，再选择所需文件格式。较大的图片或长文档生成时可能需要稍等；完成后按提示保存文件。', 'Inspect the page preview and export filename, then choose the required format. Large images or long documents may take a moment to generate. Save the file when prompted.'],
      ['保留可编辑版本', 'Keep an editable version', '已生成文件可到“导出内容管理”再次下载。想恢复全部可编辑资料，请使用设置中导出的个人资料、学习数据与附件备份；导出成稿不会替代进度备份。', 'Generated files can be downloaded again in Exported documents. Use a complete JSON file from Save file to restore all editable records. Exported documents do not replace a workspace backup.']
    ]
  }
};

Object.assign(pageHelpContent52,{
 information:{title:['信息录入','Personal information'],sections:[['管理个人资料','Manage personal records','打开对应类别录入、编辑或整理资料。排序会影响沿用底稿顺序的简历版本。','Open a category to add, edit or organize personal records. Ordering applies to resume versions that inherit their source order.']]},
 materials:{title:['资料中心','Materials'],sections:[['管理原件与附件','Manage originals and attachments','打开文件、图片或已上传简历。移除引用前先核对材料使用情况。','Open your files, images or uploaded resumes. Check where a material is used before removing a reference.']]},
 universities:{title:['院校与考试','Universities and exams'],sections:[['查看院校与考试信息','Find universities and exam information','浏览院校并收藏目标院校，或打开考试信息查看日期及资料。','Browse universities and save your targets, or open Examination calendar for dates and information.']]},
 resumes:{title:['简历管理中心','Resume manager'],sections:[['版本隔离','Independent versions','最近修改区域是已有简历的快捷入口。新建、复制、重命名或设置院校；每份简历的内容与设计互不影响，删除需要两次确认。','Manage independent resume versions, targets and copies. Deletion requires two confirmations.']]},
 'export-center':{title:['统一导出中心','Export center'],sections:[['先核对再导出','Review before exporting','选择当前版本和文件格式，检查内容及分页后确认导出。文件名不修改版本名称；保存失败会停止导出。所有Word模板保持原生可编辑。','Select a version, filename and format, inspect preflight and preview, then export. All Word templates remain editable.']]},
 'learning-review':{title:['错题与收藏','Review and collections'],sections:[['待复习与已掌握','Review and mastery','错题按永久题目身份保留一条记录。收藏夹由你手动整理；掌握状态与收藏相互独立。筛选后可组卷，整组提交后再查看答案及笔记。','Mistakes are deduplicated by identity. Folders and mastery are independent. Submit a complete group before viewing answers and notes.']]},
 'question-bank':{title:['题库管理','Question bank management'],sections:[['逐题维护','Edit individual questions','浏览、搜索和分页读取题目，可直接新增或修改题目。旧JSON不会静默覆盖本地修改；导入冲突须明确选择，学习历史与个人笔记保留。','Browse, search and edit individual questions. Imports detect conflicts with local edits and preserve learning history.']]},
 'quiz-history':{title:['答题历史','Practice history'],sections:[['当时的评分依据','Historical grading','历史保留交卷时的题目、答案和分数快照。之后更改题库标准答案不会重算过去的成绩；正在作答的同题不显示旧解析或笔记。','Results retain question and grading snapshots from submission. Later bank changes do not recalculate scores.']]},
 'learning-stats':{title:['学习统计','Learning statistics'],sections:[['统计口径','Counting rules','可查看最近7天、30天及全部记录。作答题次与不同题目数分开计算，未提交练习不计入正式统计。','Choose seven days, thirty days or all time. Attempts and unique questions are counted separately; drafts are excluded.']]},
 'resume-editor':{title:['简历编辑工作区','Resume editor'],sections:[['继承、独立、隐藏','Inheritance, overrides and visibility','字段可继承底稿、使用当前版本独立内容，或单独隐藏。主动清空也是独立修改；同步底稿需要确认。撤销和重做在保存后仍可使用。','Inherit master values, override independently, or hide fields. Empty overrides are preserved and restores require confirmation.']]},
 'resume-review':{title:['简历只读审阅','Read-only resume review'],sections:[['安全审阅','Safe reading','精简版和空间不足时使用只读审阅。可以查看当前版本与进入导出；内容编辑和排版请在宽屏完整版进行。','Read and export the selected version. Use full mode in a wider viewport to edit its content and design.']]},
 question:{title:['题目与个人笔记','Question and notes'],sections:[['同一份笔记','Shared personal notes','个人笔记独立保存并在各学习页面共享。题目处于未交卷练习中时，旧笔记和标准解析暂不显示，提交后恢复。','Personal notes are shared across learning views and stay separate from standard explanations. They are hidden while the question is in an unfinished group.']]}
});

function getPageHelp52(route = ctx.state?.route || 'home', studioTab = ctx.studioTab || 'content') {
  const currentRoute = String(route || 'home');
  const routeType = currentRoute.split(':',1)[0];
  const aliases = {
    backup:'settings', 'reading-book':'reading-progress', introduction:'self-introductions',
    'practice-dashboard':'learning-stats'
  };
  const pageKey = Object.hasOwn(aliases,routeType) ? aliases[routeType] : routeType;
  const entry = pageKey === 'studio' ? studioHelpContent52[studioTab] || studioHelpContent52.content :
    Object.hasOwn(pageHelpContent52,pageKey) ? pageHelpContent52[pageKey] : null;
  const content = entry || {
    title: ['当前页面', 'Current page'],
    sections: [['使用当前页面', 'Using this page', '通过功能中心选择需要的工具。修改工作区后点击“保存进度”。备份和换设备请到设置中的“导入与导出”。', 'Choose a tool from its center. Click Save progress after editing your workspace. Use Settings > Import & export for backups and transfers.']]
  };
  return {
    key: currentRoute + (pageKey === 'studio' ? ':' + studioTab : '') + ':' + (ctx.state?.uiLang || 'zh'),
    title: tr(...content.title) + tr(' · 使用提示', ' · Help'),
    html: content.sections.map(([zhTitle,enTitle,zhText,enText]) => '<section><h3>' + esc(tr(zhTitle,enTitle)) + '</h3><p>' + esc(tr(zhText,enText)) + '</p></section>').join('')
  };
}

export { getPageHelp52 };
