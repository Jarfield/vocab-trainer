// Explicit word lists only. These are memory cues, not automatic etymologies.
(() => {
  const cues = new Map();
  const add = (words, cue) => words.split(" ").forEach(w => cues.set(w, cue));
  const rows = `
disease|联想 dis- + ease（舒适）→ 身体不适。a disease of society 把疾病比作社会弊病。
capable|be capable of doing 能做某事。联想 ability 能力。
toll|桥上收费 toll，钟敲响 toll，新闻里 death toll 是死亡人数。
valid|a valid ticket 能用，a valid reason 站得住脚。
crowd|a crowd of fans 一群粉丝，crowd into the hall 挤进大厅。
communication|communicate 交流 → communication 交流、通信。想象两人互发消息。
scary|scare 吓 → scary 吓人的。电影 scary，观众 scared。
ridiculous|ridicule 嘲笑 → ridiculous 荒唐得让人发笑。
account|account for 30% 占三成，account for the delay 解释迟到原因，give an account of 叙述。
virtual|virtual reality 虚拟现实。a virtual certainty 几乎可以肯定的事。
grave|想象在坟墓 grave 前神色严肃。a grave mistake 严重错误。
access|access to the library 进入图书馆的权限，access files 读取文件。
fort|搭配 a stone fort 石头堡垒。联想 fortress 要塞。
accident|by accident 偶然地，a traffic accident 交通事故。
attempt|attempt to climb 尝试攀登，at the first attempt 第一次尝试。
cable|a charging cable 充电线，a cable car 缆车。共同点是线缆。
terrific|a terrific performance 精彩的演出。和 terrible 糟糕的区分开。
gear|换挡 change gear，登山装备 climbing gear。
boom|想象一声巨响 boom 后，生意突然兴隆 business booms。
urban|urban 城市的 ↔ rural 农村的。suburb 是郊区。
credit incredible credible credentials|cred 联想“相信”。credit 信用，credible 可信，incredible 难以置信，credentials 证明资历的凭据。
benefit|bene 联想“好”。benefit from exercise 从运动中受益。
effective|effect 效果 → effective 有效果的。efficient 侧重效率高。
complex|a complex problem 复杂的问题，a shopping complex 购物中心。想象许多部分组合在一起。
distribution|distribute 分发 → distribution 分配、分布。想象地图上的配送点。
universe|uni- 联想“一”。把万物看作一个整体，就是宇宙。
estate|real estate 房地产。想象一片有房子和土地的庄园。
dual|dual cameras 双摄像头。联想 duo 二人组。
economy|economy class 经济舱，the global economy 全球经济。
vision visual invisible visualize envisage|vis 联想“看”。vision 视力、愿景，visual 视觉的，invisible 看不见的，visualize 在脑中成像。
specific|对比 general 笼统的。a specific example 一个具体例子。
tunnel|light at the end of the tunnel 隧道尽头的光。
basis|base 底座 → basis 基础。on a daily basis 每天。
series|a TV series 电视剧，一集接一集。
dramatic dramatically|drama 戏剧 → dramatic 戏剧性的、显著的。prices rose dramatically 价格猛涨。
navigation|navigate 导航 → navigation 导航、航行。想象地图给你指路。
response|respond 回应 → response 回答、反应。in response to 回应……
project reject rejection inject eject objection object objective subjective|ject 联想“投”。project 投射，reject 扔回去即拒绝，inject 注入，eject 弹出。object to 表示反对。
audience|aud 联想“听”，audio 音频 → audience 听众、观众。
preview previous previously|pre- 在前。preview 提前看，previous 之前的，previously 以前。
submit transmit transmission mission dismiss emit emissions intermittent|mit / miss 联想“送出”。submit 提交，transmit 传送，emit 排放，emissions 排放物，dismiss 让人离开。
transfer conference confer reference preference preferable|fer 联想“带”。transfer 转移，refer to 指向、提及，prefer 更喜欢，confer 商议或授予。
abstract contract extract distract attract attractive subtract tract|tract 联想“拉”。extract 抽出，distract 拉走注意力，attract 吸引，subtract 减去，contract 收缩、合同。
transport deport|port 联想“运送”。transport 运输，deport 驱逐出境。
prescription subscribe manuscript describe ascribe|scrib / script 联想“写”。describe 描写，manuscript 手稿，prescription 处方，subscribe 订阅。
pressure expression depression depress suppress repression oppress|press 压。pressure 压力，express 表达，depress 压低，suppress 压制，oppress 压迫。
verdict predict dictate contradict contradiction|dict 联想“说”。predict 预言，dictate 口述，contradict 反驳，verdict 裁决。
transform reform conform format formulate|form 形态。transform 改变形态，reform 改革，conform to 符合，formulate 制订。
pose expose dispose oppose impose imposed compose|pose 联想“放”。expose 放在外面即暴露，impose on 强加于，oppose 反对，compose 组成、创作。
proceeding progressive aggressive exceed exceedingly|ceed / gress 联想“走”。proceed 继续进行，progress 前进，exceed 超出，aggressive 有攻击性的。
acceptance concept reception exception perceive perception conceive conception deceive|cept / ceive 联想“接收”。perceive 感知，perception 感知、看法，receive 收到，conceive 构想。
interrupt disrupt rupture abrupt erupt corrupt|rupt 联想“断裂”。interrupt 打断，disrupt 扰乱，rupture 破裂，erupt 爆发。
conduct productive productivity induce deduce deduct|duc / duct 联想“引导”。conduct 引导、实施，induce 引起，deduce 推断，deduct 扣除。
include inclusive exclude exclusive conclude conclusive preclude|clud / clus 联想“关”。include 圈在里面，exclude 排除，conclude 作结，preclude 使不可能。
convert divert invert avert|vert 联想“转”。convert 转换，divert 转移，invert 颠倒，avert 避免、转开。
perspective prospective prospect aspect spectacle respective irrespective|spect 联想“看”。perspective 视角，prospect 前景，prospective 未来的、潜在的，aspect 方面。
construction construct destruction destructive instruct instructional|struct 联想“建”。construct 建造，destruction 破坏，instruct 指导。
biography bibliography graphic paragraph|graph 联想“写、画”。biography 传记，bibliography 参考书目，graphic 图像的，paragraph 段落。
telecommunications|tele- 远距离 + communications 通信 → 电信。
intermittent|intermittent rain 时停时下的雨。想象断断续续的信号。
objective subjective|objective 基于客观事实，subjective 带有个人看法。an objective 作名词指目标。
objection|object to 反对 → raise an objection 提出异议。
mission|a rescue mission 一项救援任务。想象被派出去执行任务。
commitment commit|commit to a plan 承诺执行计划，commitment 承诺、投入。commit a crime 犯罪。
tract|a tract of land 一大片土地。digestive tract 消化道。
respective irrespective|their respective roles 他们各自的角色。irrespective of 不考虑、无论。
exceedingly|exceed 超过 → exceedingly difficult 极其困难。
exception|except 除了 → exception 例外。no exception 无一例外。
conclusive|conclusion 结论 → conclusive evidence 足以下定论的证据。
assignment|assign 分派 → assignment 分派的任务、作业。
designate|designate a meeting place 指定集合地点。designated area 指定区域。
reserved|reserved seats 预留座位，a reserved person 性格内敛的人。
conservative|conserve 保留 → conservative 保守的。a conservative estimate 保守估计。
formulate|formulate a plan 制订计划，想象让想法逐渐成形。
conservation conservative reserve reservation preserve conserve reserved|serv 联想“保存”。conserve 节约、保护，preserve 保存，reserve 预留。
significant significantly signal signify assignment assign resign design designate|sign 标记。signal 信号，signify 表示，significant 重要的、显著的，assign 分派，resign 辞职。
involve involvement revolve|volv 联想“卷、转”。involve 卷入、涉及，revolve 围绕旋转。
eliminate elimination|eliminate a wrong answer 排除错误答案。-tion 把动作变为名词。
sustain sustained sustainable|sustain 维持，sustained 持续的，sustainable 能长期维持的、可持续的。
contaminate contaminated|contaminate water 污染水，contaminated water 被污染的水。
imply implication implications|说话者 imply 暗示，听者 infer 推断。implications 也指潜在影响。
correlate correlated correlation|co- 一起 + relate 联系。两条曲线一起变动，表示相关。
devastate devastating|洪水摧毁村庄 devastate a village，造成 devastating damage 毁灭性损失。
differentiate differentiation distinct distinction|differentiate A from B 区分两者，distinct 明显不同的，distinction 区别。
enact enacted|en- 使 + act 法案。enact a law 颁布法律。
exempt exemption|tax-exempt 免税的，tax exemption 免税。想象账单上划掉税款。
hamper hampering|大雪阻碍交通 heavy snow hampers traffic。
inhibit inhibition|inhibit growth 抑制生长。inhibition 也指内心的顾虑、拘束。
notify notified|notice 通知 → notify 通知某人。手机弹出一条 notification。
presume presumably|presume 推测 → presumably 据推测、大概。还没有证实。
prioritize priority|prior 在先 → priority 优先事项 → prioritize 优先处理。
surpass outperform outperformed|surpass 超过，out- 超过 + perform 表现 → 比别人表现好。
overstate overstated|over- 过度 + state 陈述 → 夸大。对照 understate 轻描淡写。
aggravate aggravated exacerbate|aggravate / exacerbate the problem 使问题恶化。与 alleviate 减轻相反。
alleviate mitigate|alleviate pain 缓解疼痛，mitigate risks 降低风险。程度变轻。
bolster bolsters|想象枕垫托住后背。bolster confidence 增强信心。
assert asserts affirm affirmed|assert one's rights 主张权利，affirm one's support 确认支持。
entail entails|The job entails travel. 做这份工作就得出差。entail 必然涉及。
evoke evokes evoking|一首老歌 evokes memories 唤起回忆。联想 vocal 声音。
originate originates|origin 起源 → originate from 起源于。
incorporate incorporates|把新建议纳入计划 incorporate suggestions into a plan。
suffice suffices|sufficient 足够的 → One example will suffice. 一个例子就够了。
concede|辩论中让一步。concede a point 承认对方有一点说得对。
disregard|dis- 否定 + regard 重视 → 无视。disregard a warning 无视警告。
refute|refute a claim 用证据驳倒一个说法。区别 refuse 拒绝。
oversee|over 在上方 + see 看 → 监督。区别 overlook 忽略。
vanish|vanish into thin air 消失得无影无踪。
maximize|maximum 最大值 → maximize profits 使利润最大化。
reassure|re- 再次 + assure 保证 → 让人重新安心。
ascertain|抓住 certain 确定的。ascertain the cause 查明原因。
activate activated|active 活跃的 → activate 激活，想象按下启动键。
accompany accompanying|company 陪伴 → accompany 陪同、伴随。
overlap overlapping|两张纸部分叠在一起，重叠的地方就是 overlap。
underlie underlying|under 在下面 + lie 位于 → 构成基础。underlying cause 深层原因。
intrigue intrigued|谜题引起兴趣 intrigue me，我很感兴趣 I am intrigued。
reproach reproaching|reproach someone for being late 因迟到责备某人。
determine determining|determine the result 决定结果，determine the cause 查明原因。
rotate rotating|想象轮子绕轴旋转。the Earth rotates 地球自转。
weed weeding|weed 杂草 → weed the garden 给花园除草。weed out 淘汰。
stifle stifled|stifle a laugh 强忍住笑。想象捂住嘴，压住声音。
escort escorted|警车护送车队。escort 可指护送的人或护送这个动作。
flock flocked|a flock of birds 一群鸟，people flock to 人们蜂拥而至。
mingle|两种颜色混合 mingle，聚会上 mingle with guests 和客人交际。
scrape|想象刮掉车窗上的冰 scrape off ice。
bounce|球落地又弹起 bounce，bounce back 恢复。
cognitive cognition|cognition 认知 → cognitive ability 认知能力。联想 recognize 认出。
behavioural behavior|behave 表现 → behavior 行为 → behavioural 行为的。
chronic|chron 联想时间。chronic pain 长期疼痛，慢性的。
formidable|a formidable opponent 强大得令人畏惧的对手。
redundant redundancy|同一句写了两遍，第二遍就是 redundant 多余的。redundancy 冗余。
prone|be prone to errors 容易出错。想象身体往某一边倾。
fragile|快递盒上写着 FRAGILE，玻璃易碎。
vulnerable vulnerability|vulnerable to attack 易受攻击的，vulnerability 弱点、脆弱性。
intuitive intuition|intuition 直觉 → intuitive 凭直觉的、容易上手的。
deliberate deliberately|deliberate 作动词指仔细考虑，作形容词指故意的、慎重的。deliberately 故意地。
speculative speculate|speculate about the future 猜测未来，speculative 推测性的、投机的。
unanimous|联想 uni- 一。所有人一个声音，一致同意。
constituent|constitute 组成 → constituent 组成部分，也可指选民。
aesthetic aesthetically|aesthetic appeal 美感，aesthetically pleasing 赏心悦目。
juvenile|juvenile court 少年法庭。也可指举止幼稚。
vocal|voice 声音 → vocal 声音的、直言不讳的。
legitimate legitimacy|a legitimate reason 正当理由。legitimacy 合法性、正当性。
apparent apparently|apparent 明显的、表面上的。apparently 看起来如此，未必属实。
optical|optical illusion 视觉错觉。眼睛看到的和实际不同。
shrewd|a shrewd buyer 精明的买家，能看出真正的价值。
thrifty|thrift 节俭 → thrifty 节约的。想象每月都能存钱。
malicious|mal- 坏，malice 恶意 → malicious 恶意的。
majestic|majesty 威严 → majestic mountains 雄伟的群山。
lavish|lavish spending 挥霍，lavish praise 大加赞扬。共同点是给得多。
tenured|tenure 任期、终身教职 → a tenured professor 有终身教职的教授。
hybrid|hybrid car 混合动力车，两种动力结合。
conventional conventionally|convention 惯例 → conventional 传统的、常规的。
arbitrary arbitrarily|an arbitrary decision 武断的决定，想象随手一指就决定了。
skeptical skeptically|be skeptical about 对……持怀疑态度。想象听完挑起眉毛。
tentative tentatively|a tentative plan 暂定计划，先用铅笔写，方便再改。
intrinsic intrinsically|intrinsic value 内在价值。对照 extrinsic 外在的。
persistent persistently|persist 坚持 → persistent 坚持不懈的、持续的。
approximately|approximate 近似的 → approximately 大约。联想约等号 ≈。
completely|complete 完整的 → completely 完全地。
particularly especially|particular 特定的 → particularly 尤其，和 especially 一样突出某一项。
personally|personal 个人的 → personally 就我个人而言、亲自。
incidentally|incident 事件 → incidentally 顺便说一句。想象突然想起一件小事。
literally|literal 字面的 → literally 按字面意思、确实。
extravagantly|extravagant 奢侈的 → spend extravagantly 花钱大手大脚。
evasively|evade 回避 → answer evasively 闪烁其词地回答。
principally|principal 主要的 → principally 主要地。区别 principle 原则。
barely|barely enough 刚刚够。barely hear 几乎听不见。
substantially|substantial 大量的、实质的 → increase substantially 大幅增长。
inevitably|inevitable 不可避免的 → inevitably 不可避免地。
overwhelmingly|overwhelm 压倒 → overwhelmingly 以压倒性优势。
notwithstanding|联想 despite。notwithstanding the rain 尽管下雨。
traits|personality traits 性格特征，想象一个人的几个鲜明特点。
consequences|face the consequences 面对后果。事情发生后跟着来的结果。
domains|研究领域 research domains，也可指网络域名。
stances|take a stance 表明立场。想象你站在哪一边。
prototypes|proto- 最初 + type 类型 → 第一批样品、原型。
patterns|布上的重复图案，数据中反复出现的规律，都叫 patterns。
adolescents|adolescence 青春期 → adolescents 青少年。
scenarios|想象电影场景。possible scenarios 各种可能的情形。
vibrations|vibrate 振动 → vibrations 振动。想象手机在桌面上震动。
remnants|联想 remain 剩下。remnants of a wall 墙的残余部分。
marvels|marvel at 对……惊叹。natural marvels 自然奇观。
equity|equ- 联想平等。social equity 社会公平，金融语境还指股权。
impetus|give impetus to 给……以推动力。想象推车起步那一下。
mortality|mortal 会死的 → mortality rate 死亡率。
uncertainty uncertain|un- 不 + certain 确定 → uncertain 不确定的 → uncertainty 不确定性。
discourse|public discourse 公共讨论，学术语境也指话语、语篇。
infringement|infringe 侵犯 → copyright infringement 侵犯版权。
rehabilitation|想象受伤后重新练习走路，rehabilitation 康复、复健。
outlet|out + let 联想“让它出去”。水的出口、情绪的宣泄途径，也指销售网点。
spectrum|从红到紫的光谱 → a broad spectrum 范围很广。
dispersion|disperse 分散 → dispersion 散布，想象人群散开。
remedy|a remedy for a cold 感冒药，remedy a problem 纠正问题。
offspring|想象从老树旁长出的新苗。offspring 后代、子女。
stereotype|把一类人都套进同一个模子，形成刻板印象。
maneuver|想象司机巧妙地把车倒入窄位。maneuver 巧妙操作、策略。
irony|消防站失火，这样出人意料的反差就是 irony 讽刺。
predator|predator 捕食者 ↔ prey 猎物。想象鹰追兔子。
layman|in layman's terms 用外行也听得懂的话。
undermine|想象从下面挖空地基。undermine trust 逐渐削弱信任。
sergeant|想象军士 sergeant 给士兵下口令。对比 lieutenant 中尉。
primary primarily prime|prim 联想“第一”。primary 首要的、初级的，primarily 主要地，prime 首要的、黄金时期。
command demand recommend|command 命令，demand 强烈要求，recommend 推荐。想象命令、要求、建议三种语气。
impact|想象撞击留下痕迹。the impact of technology 技术造成的影响。
provision provided|provide 提供 → provision 供应、规定，provisions 给养。provided that 只要。
coward|想象一遇事就躲在别人身后的胆小鬼。cowardly 胆怯的。
region regional|region 地区 → regional 当地的、区域性的。
kit|first aid kit 急救包，tool kit 工具箱。都是一套用具。
potential|potential energy 势能，尚未释放的能量 → 潜力、潜在的。
solution solve resolve dissolve|solve 解决 → solution 解决方案。盐溶解 dissolve 在水里形成溶液 solution。
van|想象搬家时用的厢式货车 a moving van。
bust|a marble bust 大理石半身像。go bust 破产，想象石像碎裂。
appeal|appeal to me 吸引我，appeal for help 呼吁援助，file an appeal 提出上诉。
item|购物清单上的一项 an item on the list。
assume assumption|assume that 假定，assume responsibility 承担责任。把想法当真，或把责任接过来。
nutrition nutritious nutrient|nutrition 营养，nutritious 有营养的，nutrient 营养物质。
feature|手机的特色功能 a key feature，面部特征 facial features，电影由谁主演也可用 feature。
definitely define definition definite indefinite definitive|fin 联想“界限”。define 划定含义，definition 定义，definite 明确的，indefinite 不确定的，definitive 权威的、最终的。
similar similarity assimilate assimilation|simil 联想“相似”。similar 相似的，assimilate 吸收、同化，assimilation 同化过程。
bud|花还没开时是 bud 花蕾。nip it in the bud 把它扼杀在萌芽中。
assault attack offensive|attack 泛指攻击，assault 指袭击，go on the offensive 发动进攻，offensive 也可指冒犯的。
clue|侦探顺着一条线索 a clue 找到答案。
attitude|attitude towards work 对工作的态度。和 altitude 海拔只差一个字母。
essential essence|essence 本质、精华 → essential 本质的、必不可少的。
divorce|离婚 divorce → divorce theory from practice 把理论和实践割裂开。
mass massive|a mass of clouds 一大团云，mass production 大量生产，massive 巨大的。
fund finance financial|fund 基金、资助，finance 财政、提供资金，financial 财务的。想象给项目拨款。
multiple multiply multitude|multi- 多。multiple 多个的、倍数，multiply 相乘、繁殖，a multitude of 大量。
various variation vary variety|vary 变化 → variation 变化、变体，various 各种各样的，variety 多样性。
version|the latest version 最新版本，his version of events 他对事件的说法。
alcohol|alcohol 酒精。alcohol-free 不含酒精的。
rating|rate 打分 → a five-star rating 五星评价。
trademark|trade 商业 + mark 标记 → 商标，也指独特标志。
coverage|cover 覆盖 → media coverage 媒体报道，insurance coverage 保险范围。
confidence confident confidential faith|fid 联想“信”。confidence 信心，confident 有信心的，confidential 机密的。have faith in 信任。
sample|试吃摊上的一小份 sample 样品。sample the food 品尝食物。
automatic autonomous autonomy automobile|auto- 自己。automatic 自动的，autonomous 自主的，autonomy 自主权。
suite|hotel suite 酒店套房，software suite 软件套装。区别 suit 西装。
client|律师的委托人、公司的客户都是 client。
luxury|luxury goods 奢侈品。能睡个懒觉也是 a luxury 奢望。
fantastic fantasy|fantasy 幻想 → fantastic 奇异的、极好的。好到像梦一样。
professional profession specialist specialty specialize|profession 职业，professional 专业的、专业人士。specialize in 专攻，specialty 专长。
arrest|警察让人停下来 arrest 逮捕，arrest one's attention 吸引注意。
federal federation|federation 联邦、联合会 → federal government 联邦政府。
species|endangered species 濒危物种。单数复数都写 species。
garbage|garbage bin 垃圾桶。talk garbage 说废话。
commission committee|committee 委员会，commission 也可指委员会，或委托、佣金。earn a commission 赚佣金。
draft|first draft 初稿，draft a plan 起草计划。想象铅笔打草稿。
council|city council 市议会。区别 counsel 建议、劝告。
therefore furthermore moreover nonetheless thereafter beforehand henceforth|therefore 因此，furthermore / moreover 此外，nonetheless 尽管如此，thereafter 此后，beforehand 事先，henceforth 从今以后。
abuse|abuse power 滥用权力，child abuse 虐待儿童。都涉及不当对待。
classical classic|classical music 古典音乐，a classic example 典型例子，a classic 一部经典作品。
closet|想象关上门的壁橱。in the closet 藏在衣柜里。
package|pack 打包 → package 包裹，a package of measures 一整套措施。
label|瓶上的标签 label → label someone 给某人贴标签。
procedure process processing|process 过程、处理，processing 加工，procedure 按步骤操作的程序、手续。
auction|想象竞买者举牌出价。sell at auction 拍卖。
component compound composition|com- 一起。component 组成零件，compound 复合物，composition 构成、作品。
album|photo album 相册，music album 专辑。都把作品收在一起。
boring|事物 boring 令人厌烦，人感到 bored 无聊。
security secure|secure 安全的、确保 → security 安全、保障。security check 安检。
represent presentation representative|present 呈现，presentation 展示，represent 代表、描绘，representative 代表。
crime criminal|crime 罪行 → criminal 犯罪的、罪犯。
military militant|military 军事的，militant 好战的、激进的。想象军队与激进分子。
status|status bar 状态栏，social status 社会地位。都说明处在什么位置。
application apply applicant|apply for 申请，apply to 适用，apply a rule 运用。application 申请、应用。
bonus|工资之外多出的一笔 bonus 奖金。an added bonus 额外好处。
scale|秤上有刻度 scale，地图有比例尺 scale。on a large scale 大规模地。
rape|rape 指强奸。农业语境中 oilseed rape 指油菜。
literature literacy literal|liter 联想文字。literature 文学、文献，literacy 读写能力，literal 字面的。
crisis critical|a financial crisis 金融危机，critical 关键的、危急的，也可指批判性的。
unique|uni- 一。独一份就是 unique 独特的。
vehicle|vehicle 车辆，a vehicle for ideas 传播思想的载体。
alien alienate|alien 外来的、外星人。alienate friends 使朋友疏远。
assure ensure insurance|assure somebody 向人保证，ensure safety 确保安全，insurance 保险。
congress|想象议员聚到一起开会。Congress 国会，a congress 代表大会。
champagne|庆祝时打开的香槟酒。Champagne 也指香槟产区。
complicated complication intricate|complicate 使复杂 → complicated 复杂的，complication 并发症、复杂情况。intricate 错综复杂的。
initial initiate initiative|init 联想“开始”。initial 最初的、首字母，initiate 发起，take the initiative 主动行动。
statement|state 陈述 → statement 声明。bank statement 银行对账单。
guarantee warrant|guarantee 保证、保修，warrant 授权、使有理由，search warrant 搜查令。
mental mentality|mental health 心理健康，mental arithmetic 心算。都与头脑有关。
paperback|paper 纸 + back 书背，纸封面的平装书。对比 hardcover 精装书。
figure|a sales figure 销售数字，a public figure 公众人物，figure out 弄明白。
relief relieve|relieve pain 缓解疼痛 → a sigh of relief 松了一口气。disaster relief 救灾。
squad|rescue squad 救援小队。想象一小组人一起出动。
electronic electrical electric electricity electron electrify electrician|electric 电动的，electrical 与电有关的，electronic 电子的，electrician 电工，electrify 使通电。
regulation regulate regular|regulate 管理、调节 → regulation 规章。想象交通规则调节车流。
extreme ultimate maximum minimum|extreme 极端的，ultimate 最终的、极致的，maximum 最大值，minimum 最小值。
nasty|a nasty smell 难闻的气味，a nasty person 讨厌的人。
recreation|recreation 娱乐、消遣。联想休息后重新有了活力。
anonymous|anonymous letter 匿名信。想象信末没有署名。
ruin|ruin a plan 毁掉计划，in ruins 成为废墟。
responsible responsibility liable liability|responsible for 对……负责，liable for 负法律责任，liability 责任、负债。liable to 还可指易于。
acid|acid rain 酸雨。acid remarks 尖酸的话。
negative positive|negative 否定的、负的 ↔ positive 肯定的、正的。想象正负号。
legal illegal legislation legitimate|leg 联想法律。legal 合法的，illegal 非法的，legislation 立法、法规，legitimate 合法的、正当的。
flat|flat road 平坦的路，flat tire 瘪了的轮胎，a flat 一套公寓。
beyond|beyond the river 在河对岸，beyond my ability 超出我的能力。
court|tennis court 网球场，go to court 上法庭。想象各有规则的场地。
volume|调音量 volume，一卷书 a volume，物体占据的体积 volume。
weird|a weird dream 一个古怪的梦。联想醒来后仍觉得不可思议。
sensitive sentiment sensational sensible sensation|sens / sent 联想感觉。sensitive 敏感的，sensible 明智的，sentiment 情感，sensational 轰动的。
academic academy|academy 学院 → academic 学术的、学者。
module|课程的一个单元，机器的一个模块，都叫 module。
connection connect|connect 连接 → connection 联系、连接。想象两地之间的一条线。
passion passionate|passion 热情 → passionate about 热爱。想象谈到爱好时两眼放光。
comprehensive comprehension comprehend|comprehend 理解 → comprehension 理解力。comprehensive 强调范围全面。
scheme|a training scheme 培训计划，a dishonest scheme 骗局。想象事先安排的步骤。
crew|cabin crew 机组乘务员，film crew 摄制组。一起干活的一组人。
disaster disastrous catastrophe|disaster 灾难 → disastrous 灾难性的。catastrophe 大灾难。
panic|panic button 紧急按钮，in a panic 陷入恐慌。
entertainment entertain|entertain 招待、使开心 → entertainment 娱乐。
recall|re- 再次 + call 叫回 → 召回产品，也把记忆叫回来。
mobile mobilize|mobile 可移动的 → mobilize 动员、调动。
domain|a domain name 域名，a research domain 研究领域。
bull|bull 公牛，bull market 牛市。想象牛角向上顶。
wallet|把纸币和卡片放进钱包 wallet。
senator|Senate 参议院 → senator 参议员。
vice|vice president 副总统。单独的 vice 可指恶习。
border|cross the border 越过边界，a decorative border 装饰边框。
bang|门砰的一声关上。a loud bang 一声巨响。
deny denial|deny doing 否认做过，deny access 拒绝进入。denial 否认。
spy|a spy 间谍，spy on someone 暗中监视某人。
engine|search engine 搜索引擎，car engine 汽车发动机。都是驱动核心。
religion religious|religion 宗教 → religious belief 宗教信仰。
instance|for instance 例如，in this instance 在这个具体情况下。
fake|fake news 假新闻，fake a smile 装出笑容。
display|on display 展出，display screen 显示屏。把东西展示出来。
assistance assist aid|assist 帮助 → assistance 援助。first aid 急救。
string|a string of pearls 一串珍珠，a string of events 一连串事件。
educational education educate|educate 教育 → education 教育 → educational 有教育意义的。
forum|想象大家公开讨论问题。online forum 网络论坛。
survey|survey the land 勘测土地，conduct a survey 开展调查。都要全面查看。
mature maturity premature|mature 成熟的，maturity 成熟，pre- 提前 → premature 过早的。
argue argument|argue with 争论，argue that 主张，argument 论点、争论。
majority minority|major 大的 → majority 多数。minor 小的 → minority 少数。
purchase|purchase 买入，proof of purchase 购物凭证。
owe|owe money 欠钱，owe success to 把成功归功于。两者都记“欠”。
convention|at a convention 参加大会，by convention 按惯例。
author authority authorize authoritative|author 作者，authority 权威、当局，authorize 授权，authoritative 权威的。
manual manuscript manufacturer manufacture|manu 联想“手”。manual 手工的、手册，manuscript 手稿，manufacture 制造，manufacturer 制造商。
aware awareness|be aware of 意识到，raise awareness 提高认识。
defeat|defeat a rival 击败对手，suffer defeat 遭遇失败。
addition additional|add 加 → addition 增加、加法，additional 额外的。
advantage disadvantage|take advantage of 利用。dis- 否定 → disadvantage 不利条件。
proof prove approval approve disapproval|prove 证明，proof 证据。approve 赞成，approval 批准，disapproval 不赞成。
suspicious suspicion suspect|suspect 怀疑、嫌疑人，suspicion 怀疑，suspicious 可疑的、起疑的。
destiny destination predestine|destination 目的地，destiny 命运。联想人生将走向哪里。predestine 预先注定。
bug|小虫 bug 钻进程序里，联想程序故障。bug someone 烦扰某人。
directory|phone directory 电话簿，file directory 文件目录，都是便于查找的清单。
reputation|a good reputation 好名声，想象别人怎样评价你。
alternative|an alternative route 另一条路线。have no alternative 别无选择。
recognize recognition|recognize 认出、承认 → facial recognition 人脸识别。
revenue|tax revenue 税收，annual revenue 年收入。记流进来的钱。
compatible|compatible with 与……兼容。想象充电头和接口匹配。
mortgage|a home mortgage 住房抵押贷款。用房子作抵押。
workshop household background nickname database staircase sightseeing outbreak commonplace worthwhile watertight|试着找两个熟词。work + shop 作坊、研讨会，house + hold 家庭，back + ground 背景。
admit admission|admit a mistake 承认错误，admit visitors 允许访客进入，admission 入场、承认。
permanent temporary contemporary|permanent 永久的 ↔ temporary 暂时的。contemporary 同时代的、当代的。
privacy private|private 私人的 → privacy 隐私。想象把门关上。
employ employment unemployment employee employer|employ 雇用，employer 雇主，employee 雇员，employment 就业，unemployment 失业。
output input|out 向外 + put 放 → 输出。in 向内 + put 放 → 输入。
annual anniversary|ann 联想“年”。annual 每年的，anniversary 周年纪念日。
sequence subsequent consequence consecutive successive|sequ 联想跟随。sequence 顺序，subsequent 随后的，consequence 后果，successive 连续的。
extraordinary extravagant|extra- 超出，ordinary 普通 → extraordinary 非凡的。extravagant 奢侈的。
external internal international interpersonal|external 外部的 ↔ internal 内部的。inter- 在……之间，international 国际的，interpersonal 人际的。
independence independent dependent dependence|depend on 依靠，independent 独立的，independence 独立。
flexible flexibility reflect reflection|flex 联想弯曲。flexible 灵活的，reflect 反射、反思，reflection 倒影、反思。
principal principle|principal 是主要的，也指校长。principle 是原则。记住校长身边有个 pal 朋友。
coincidence coincide coherent cooperation cooperative collaboration|co- 一起。coincide 同时发生、相符，coincidence 巧合，cooperation / collaboration 合作，coherent 连贯的。
reliable available feasible practicable permissible saleable|联想“可以”。reliable 可靠的，available 可获得的，feasible / practicable 可行的，permissible 允许的，saleable 适销的。
overcome overlook overhear overturn overflow overwhelm withhold withdraw|overcome 克服，overlook 忽略、俯瞰，overhear 无意听到，overturn 翻转，overflow 溢出，overwhelm 压倒。
withdraw withhold|withdraw 取回、撤退，withhold 扣留、不提供。一个往回拿，一个按住不给。
outbreak|break out 爆发 → an outbreak of disease 疾病暴发。
sightseeing|sight 景物 + seeing 看 → 观光。
database|data 数据 + base 基地 → 数据库。
staircase|stair 楼梯的一级 → staircase 整段楼梯。
watertight|water 水 + tight 紧密 → 不漏水的，论证也可严密无漏洞。
worthwhile|worth 值得 + while 一段时间 → 值得花时间的。
commonplace|common 常见 + place 地方 → 随处可见、平常的。
nickname|想想朋友平时怎么叫你。nickname 绰号、昵称。
symmetry hemisphere homogeneous monopoly supersonic ultraviolet|semi- / hemi- 半，hemisphere 半球。mono- 单一，monopoly 垄断。super- 超过，supersonic 超音速的。ultra- 超出，ultraviolet 紫外线。
symmetry|sym- 一起 + 联想镜子两侧对应 → 对称。
homogeneous|homo- 相同 + 联想同一类 → 同质的、均一的。
prevalent|a prevalent belief 普遍存在的看法。联想 prevail 盛行。
`;
  for (const row of rows.trim().split("\n")) add(...row.split("|"));
  window.recallCue = word => cues.get(word.toLowerCase());
})();
