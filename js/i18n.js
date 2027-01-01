export const LANG = { ko: ['한국어', 'ko'], en: ['English', 'en'], zh: ['中文', 'zh-CN'], vi: ['Tiếng Việt', 'vi'], ja: ['日本語', 'ja'] };
const T = {
  lang: ['언어', 'Language', '语言', 'Ngôn ngữ', '言語'],
  close: ['닫기', 'Close', '关闭', 'Đóng', '閉じる'],
  all: ['전체 분류', 'All sections', '全部分类', 'Tất cả nhóm món', 'すべての分類'],
  pick: ['못 먹는 재료 고르기', 'Choose what you don’t eat', '选择忌口食材', 'Chọn thứ bạn không ăn', '食べられないものを選ぶ'],
  pickHelp: ['재료를 고르면 메뉴마다 들어가는지 바로 표시해 드려요.', 'We’ll mark every dish that contains what you choose.', '选择后会在每道菜上标明是否含有。', 'Mỗi món sẽ được đánh dấu có chứa thứ bạn chọn hay không.', '選ぶと、料理ごとに入っているか表示します。'],
  apply: ['메뉴 보기', 'See the menu', '查看菜单', 'Xem thực đơn', 'メニューを見る'],
  clear: ['모두 지우기', 'Clear all', '全部清除', 'Xóa hết', 'すべて解除'],
  okN: ['고른 재료가 안 들어간 메뉴 {n}개', '{n} {n|dish|dishes} without your picks', '{n}道菜不含所选食材', '{n} món không có thứ bạn chọn', '選んだ食材が入っていない料理 {n}品'],
  okBoth: ['고른 재료가 안 들어간 메뉴 {n}개 · 음료\u00a0{m}개', '{n} {n|dish|dishes} without your picks · {m}\u00a0{m|drink|drinks}', '{n}道菜、{m}款饮品不含所选食材', '{n} món và {m} đồ uống không có thứ bạn chọn', '選んだ食材が入っていない料理 {n}品・飲み物 {m}品'],
  okDrink: ['고른 재료가 안 들어간 메뉴 없음 · 음료\u00a0{m}개', 'No dishes without your picks · {m}\u00a0{m|drink|drinks}', '没有不含所选食材的菜，饮品{m}款', '0 món và {m} đồ uống không có thứ bạn chọn', '選んだ食材が入っていない料理なし・飲み物 {m}品'],
  okNone: ['고른 재료가 안 들어간 메뉴가 없어요', 'No dishes without your picks', '没有不含所选食材的菜', 'Không có món nào không có thứ bạn chọn', '選んだ食材が入っていない料理はありません'],
  // 식사와 추가 메뉴를 나눠 적은 가게에서만 개수 아래에 작게 붙는다. 조리 기름은 여쭤 본 적이 없어서 개수 옆에 늘 같이 적는다
  split: ['(식사 {a}개, 추가\u00a0메뉴\u00a0{b}개)', '({a}\u00a0{a|meal|meals}, {b}\u00a0{b|add-on|add-ons})', '（正餐{a}道，加点{b}道）', '({a}\u00a0món\u00a0chính, {b}\u00a0món\u00a0gọi\u00a0thêm)', '（食事{a}品、追加{b}品）'],
  drinkN: ['음료 {m}개', '{m} {m|drink|drinks}', '饮品{m}款', '{m} đồ uống', '飲み物{m}品'],
  oil: ['조리 기름은 확인 전', 'Cooking oil not checked', '烹调用油尚未确认', 'Chưa xác nhận dầu ăn', '調理油は確認前'],
  oilNote: ['재료만 확인했어요. 조리 기름은 확인 전이에요.', 'We checked ingredients only. The cooking oil has not been checked yet.', '仅确认了食材，烹调用油尚未确认。', 'Chỉ mới xác nhận nguyên liệu, chưa xác nhận dầu ăn dùng để nấu.', '確認したのは食材だけです。調理油は確認前です。'],
  // 사장님의 한 그릇(추천 칸)
  owner: ['사장님의 한 그릇', 'Recommended by the owner', '店主推荐', 'Món chủ quán gợi ý', '店主のおすすめ'],
  ownerAsk: ['확인 전이에요. 직원에게 물어보세요', 'Not confirmed yet. Please ask our staff', '尚未确认，请询问店员', 'Chưa xác nhận. Hãy hỏi nhân viên', '確認前です。スタッフにお尋ねください'],
  ownerDemo: ['예시 문구예요. 실제 사장님 말씀이 아니에요.', 'Example text, not a real owner’s words.', '示例文字，并非真实店主的话。', 'Đây là câu ví dụ, không phải lời của chủ quán thật.', '見本の文です。実際の店主の言葉ではありません。'],
  edit: ['바꾸기', 'Edit', '修改', 'Sửa', '変更'],
  spicy: ['매운 것', 'Spicy food', '辣的', 'Đồ cay', '辛いもの'], notSpicy: ['맵지\u00a0않아요', 'Not spicy', '不辣', 'Không cay', '辛くありません'],
  vegOnly: ['채식해요', 'I’m vegetarian', '我吃素', 'Tôi ăn chay', 'ベジタリアンです'],
  veg: ['채식', 'Vegetarian', '素食', 'Món chay', 'ベジタリアン'],
  vegNo: ['채식 아님', 'Not vegetarian', '非素食', 'Không phải món chay', '非対応'],
  s1: ['조금 매움', 'Slightly spicy', '微辣', 'Hơi cay', '少し辛い'], s2: ['매움', 'Spicy', '中辣', 'Cay', '辛い'], s3: ['아주 매움', 'Very spicy', '特辣', 'Rất cay', 'とても辛い'],
  spice: ['맵기', 'Spice level', '辣度', 'Độ cay', '辛さ'],
  yes: ['들어 있어요', 'In the dish', '含有', 'Có', '入っています'], broth: ['육수에 들어 있어요', 'In the broth', '汤底中含有', 'Có trong nước dùng', 'だしに入っています'],
  seasoning: ['양념에 들어 있어요', 'In the seasoning', '调料中含有', 'Có trong gia vị', '調味料に入っています'],
  no: ['안 들어가요', 'Not in the dish', '不含', 'Không có', '入っていません'],
  unknown: ['직원에게 물어보세요', 'Ask our staff', '请询问店员', 'Hãy hỏi nhân viên', 'スタッフにお尋ねください'],
  tBroth: ['(육수)', '(in broth)', '（汤底）', '(trong nước dùng)', '（だし）'], tSeasoning: ['(양념)', '(in seasoning)', '（调料）', '(trong gia vị)', '（調味料）'],
  pending: ['재료는 직원에게 물어보세요', 'Ask staff about ingredients', '食材请询问店员', 'Hỏi nhân viên về nguyên liệu', '食材はスタッフに確認'],
  preview: ['인천 G20 대학생 서포터즈가 만든 미리보기, 사장님 확인 전', 'Preview made by Incheon G20 university student supporters. Not yet confirmed by the owner.', '仁川G20大学生支持者制作的预览，店主尚未确认', 'Bản xem trước do nhóm sinh viên ủng hộ G20 Incheon làm, chủ quán chưa xác nhận', '仁川G20大学生サポーターズが作ったプレビュー、店主の確認前'],
  // 사장님 확인용 링크(check)에서 preview 대신 나온다. 여쭤볼 칸은 한국어로 볼 때만 사장님께 말을 건다
  previewCheck: ['사장님 확인용, 아직 손님께 공개 전', 'For the owner to check. Not open to guests yet.', '供店主确认，尚未向顾客公开', 'Bản để chủ quán kiểm tra, chưa mở cho khách', '店主の確認用、お客様にはまだ公開していません'],
  askOwner: ['사장님께 여쭤볼 칸이에요', 'Ask our staff', '请询问店员', 'Hãy hỏi nhân viên', 'スタッフにお尋ねください'],
  askOwnerNote: ['물음표(?)가 붙은 것은 저희가 잘 몰라서 사장님께 여쭤보고 싶은 것이에요.', '', '', '', ''],
  pendPv: ['재료 확인 전', 'Ingredients not confirmed yet', '食材尚未确认', 'Chưa xác nhận nguyên liệu', '食材は確認前'],
  typical: ['일반 레시피 기준', 'Typical recipe', '按常见做法', 'Theo công thức phổ biến', '一般的なレシピによる'],
  typicalNote: ['재료 표시는 일반적인 레시피 기준이에요. 가게마다 다를 수 있어요.', 'Ingredients shown are based on typical recipes. This restaurant’s recipes may differ.', '食材按常见做法标注，各店可能有所不同。', 'Nguyên liệu được ghi theo công thức phổ biến, mỗi quán có thể khác nhau.', '食材は一般的なレシピをもとにした表示です。お店によって異なる場合があります。'],
  // 일반 레시피 기준 메뉴의 '없음'은 확정이 아니다. 늘 '보통'과 '직원에게 확인'을 같이 쓴다
  sureNo: ['{x} 안\u00a0들어가요', 'No {x}', '不含{x}', 'Không có {x}', '{x}は入っていません'],
  mayNo: ['{x} 보통 안 들어가요', 'Usually no {x}', '通常不含{x}', 'Thường không có {x}', '{x}は通常入りません'],
  mayMild: ['보통 맵지 않아요', 'Usually not spicy', '通常不辣', 'Thường không cay', '通常は辛くありません'],
  mayVeg: ['보통 고기·해산물이 안 들어가요', 'Usually no meat or seafood', '通常不含肉和海鲜', 'Thường không có thịt, hải sản', '肉・魚介類は通常入りません'],
  mayCheck: ['직원에게 확인하세요', 'Check with staff', '请向店员确认', 'Hãy hỏi lại nhân viên', 'スタッフに確認してください'],
  mayRow: ['보통 안 들어가요', 'Usually not in it', '通常不含', 'Thường không có', '通常は入りません'],
  mayN: ['고른 재료가 보통 안 들어가는 메뉴 {n}개', '{n} {n|dish|dishes} usually without your picks', '{n}道菜通常不含所选食材', '{n} món thường không có thứ bạn chọn', '選んだ食材が通常入らない料理 {n}品'],
  mayBoth: ['고른 재료가 보통 안 들어가는 메뉴 {n}개 · 음료\u00a0{m}개', '{n} {n|dish|dishes} usually without your picks · {m}\u00a0{m|drink|drinks}', '{n}道菜、{m}款饮品通常不含所选食材', '{n} món và {m} đồ uống thường không có thứ bạn chọn', '選んだ食材が通常入らない料理 {n}品・飲み物 {m}品'],
  mayDrink: ['고른 재료가 보통 안 들어가는 메뉴 없음 · 음료\u00a0{m}개', 'No dishes usually without your picks · {m}\u00a0{m|drink|drinks}', '没有通常不含所选食材的菜，饮品{m}款', '0 món và {m} đồ uống thường không có thứ bạn chọn', '選んだ食材が通常入らない料理なし・飲み物 {m}品'],
  typicalAsk: ['못 먹는 재료가 있으면 주문 전에 직원에게 물어보세요.', 'If there’s something you can’t eat, please ask our staff before ordering.', '如有忌口，点餐前请询问店员。', 'Nếu có thứ bạn không ăn được, hãy hỏi nhân viên trước khi gọi món.', '食べられないものがある方は、注文前にスタッフへお尋ねください。'],
  // 가게의 모든 메뉴가 재료 확인 전일 때 가게 이름 아래에 한 번만 나온다. 메뉴마다 붙던 표시를 대신하므로 "안 들어감"으로 읽히지 않게 쓴다
  pendingAll: ['모든 메뉴의 재료를 확인하는 중이에요. 못 먹는 재료가 있으면 주문 전에 직원에게 물어보세요.', 'Ingredients are not confirmed yet for any item. If you can’t eat something, ask our staff before ordering.', '所有餐品的食材尚未确认。如有忌口，点餐前请询问店员。', 'Nguyên liệu của tất cả các món chưa được xác nhận. Có thứ không ăn được, hãy hỏi nhân viên trước khi gọi.', 'すべてのメニューの食材を確認中です。食べられないものは、注文前にスタッフへお尋ねください。'],
  // 확인된 칸이 하나라도 있으면 partAll, 하나도 없이 짐작으로만 채웠으면 guessAll
  partAll: ['아직 확인하지 못한 재료가 있어요. 못 먹는 재료가 있으면 주문 전에 직원에게 물어보세요.', 'Some ingredients are not confirmed yet. If you can’t eat something, ask our staff before ordering.', '部分食材尚未确认。如有忌口，点餐前请询问店员。', 'Một số nguyên liệu chưa được xác nhận. Có thứ không ăn được, hãy hỏi nhân viên trước khi gọi.', '一部の食材はまだ確認できていません。食べられないものは、注文前にスタッフへお尋ねください。'],
  guessAll: ['재료는 메뉴 이름과 일반 조리법을 보고 적었어요. 못 먹는 재료가 있으면 주문 전에 직원에게 물어보세요.', 'Ingredients are based on dish names and typical recipes. If you can’t eat something, ask our staff before ordering.', '食材根据菜名和常见做法标注。如有忌口，点餐前请询问店员。', 'Nguyên liệu được ghi theo tên món và cách nấu phổ biến. Có thứ không ăn được, hãy hỏi nhân viên trước khi gọi.', '食材は料理名と一般的な作り方をもとに記載しています。食べられないものは、注文前にスタッフへお尋ねください。'],
  // 짐작으로 채운 "들어감". 단정하지 않는다
  mayHas: ['보통 {x} 들어가요', 'Usually contains {x}', '通常含{x}', 'Thường có {x}', '通常{x}が入っています'],
  maySpicy: ['보통 매워요', 'Usually spicy', '通常较辣', 'Thường cay', '通常は辛いです'],
  mayNotVeg: ['보통 채식이 아니에요', 'Usually not vegetarian', '通常不是素食', 'Thường không phải món chay', '通常はベジタリアン非対応です'],
  pendingLong: ['이 메뉴의 재료는 아직 확인 전이에요. 주문 전에 직원에게 물어보세요.', 'Ingredients for this dish are not confirmed yet. Please ask our staff before ordering.', '这道菜的食材尚未确认，点餐前请询问店员。', 'Nguyên liệu của món này chưa được xác nhận. Hãy hỏi nhân viên trước khi gọi món.', 'この料理の食材はまだ確認できていません。注文前にスタッフへお尋ねください。'],
  // 확인된 칸만 적은 메뉴. 목록에는 짧게, 상세에는 길게. 적힌 재료가 전부라고 읽히면 안 된다
  restTag: ['그 밖은 확인 전', 'Others not confirmed', '其他尚未确认', 'Còn lại chưa xác nhận', 'ほかは確認前'],
  pendingRest: ['그 밖의 재료는 아직 확인 전이에요. 주문 전에 직원에게 물어보세요.', 'Other ingredients are not confirmed yet. Please ask our staff before ordering.', '其他食材尚未确认，点餐前请询问店员。', 'Các nguyên liệu khác chưa được xác nhận. Hãy hỏi nhân viên trước khi gọi món.', 'そのほかの食材はまだ確認できていません。注文前にスタッフへお尋ねください。'],
  checked: ['사장님 확인 완료', 'Confirmed by the owner', '店主已确认', 'Chủ quán đã xác nhận', '店主が確認済み'],
  ingredients: ['들어가는 재료', 'What’s in it', '食材', 'Nguyên liệu', '入っている食材'],
  soldout: ['품절', 'Sold out', '售罄', 'Hết món', '売り切れ'], market: ['시가', 'Market price', '时价', 'Theo thời giá', '時価'],
  has: ['{x} 들어감', 'Contains {x}', '含{x}', 'Có {x}', '{x}入り'],
  askX: ['직원에게 물어보세요', 'Ask our staff', '请询问店员', 'Hỏi nhân viên', 'スタッフに確認'],
  gone: ['이 주소에는 메뉴판이 없어요.', 'There’s no menu at this address.', '此地址没有菜单。', 'Không có thực đơn ở địa chỉ này.', 'このアドレスにはメニューがありません。'],
  goneHelp: ['주소가 잘렸거나, 더 이상 쓰지 않는 메뉴판이에요. 받은 링크를 다시 눌러 보세요. 식당에 있다면 직원에게 종이 메뉴판을 달라고 해 주세요.', 'The link may be incomplete, or this menu is no longer in use. Try opening the link you received again. If you’re at the restaurant, please ask our staff for the paper menu.', '链接可能不完整，或此菜单已停用。请重新打开收到的链接。如果您在店内，请向店员索取纸质菜单。', 'Liên kết có thể bị thiếu, hoặc thực đơn này không còn được sử dụng. Hãy mở lại liên kết bạn đã nhận. Nếu đang ở quán, hãy xin nhân viên thực đơn giấy.', 'リンクが途中で切れているか、現在使われていないメニューです。受け取ったリンクをもう一度開いてください。お店にいる方は、スタッフに紙のメニューをお願いしてください。'],
  isSpicy: ['매워요', 'Spicy', '辣', 'Món cay', '辛い'], notVeg: ['채식 아님', 'Not vegetarian', '非素食', 'Không chay', 'ベジタリアン非対応'],
  show: ['직원에게 보여 주기', 'Show to staff', '出示给店员', 'Đưa nhân viên xem', 'スタッフに見せる'],
  showHelp: ['직원에게 이 화면을 보여 주세요', 'Show this screen to our staff', '请向店员出示此页面', 'Đưa màn hình này cho nhân viên xem', 'この画面をスタッフに見せてください'],
  other: ['다른 메뉴 보기', 'See other dishes', '看看其他菜', 'Xem món khác', '他の料理を見る'],
  sayNo: ['{x} 못 먹어요.', 'I can’t have {x}.', '我的忌口：{x}。', 'Tôi không dùng được {x}.', '{x}が入ったものは食べられません。'],
  sayVegOnly: ['채식만 먹어요. 고기와 해산물은 안 먹어요.', 'I’m vegetarian. I don’t eat meat or seafood.', '我吃素，不吃肉和海鲜。', 'Tôi ăn chay, không ăn thịt và hải sản.', 'ベジタリアンです。肉と魚介類は食べません。'],
  sayOther: ['이 메뉴에 들어 있으니 다른 메뉴를 추천해 주세요.', 'I can’t eat this dish, so could you recommend another one?', '这道菜里有，请推荐别的菜。', 'Món này có thứ tôi không dùng được, xin gợi ý món khác giúp tôi.', 'この料理には入っているので、別のおすすめ料理を教えてください。'],
  sayDish: ['{x} 못 먹어요. 이 메뉴에 들어가나요?', 'I can’t have {x}. Does this dish contain any?', '我的忌口：{x}。这道菜里有吗？', 'Tôi không dùng được {x}. Trong món này có không?', '{x}が入ったものは食べられません。この料理に入っていますか？'],
  saySpicy: ['매운 것을 못 먹어요. 이 메뉴는 매운가요?', 'I can’t eat spicy food. Is this dish spicy?', '我不能吃辣。这道菜辣吗？', 'Tôi không ăn được cay. Món này có cay không?', '辛いものが食べられません。この料理は辛いですか？'],
  sayVeg: ['채식만 먹어요. 이 메뉴에 고기나 해산물이 들어가나요?', 'I’m vegetarian. Does this dish contain any meat or seafood?', '我吃素。这道菜里有肉或海鲜吗？', 'Tôi ăn chay. Trong món này có thịt hay hải sản không?', 'ベジタリアンです。この料理に肉や魚介類は入っていますか？'],
  sayTake: ['이 메뉴로 할게요.', 'I’d like this one, please.', '我要点这个。', 'Cho tôi món này.', 'これをお願いします。'],
  legend: ['표시 보는 법', 'What the icons mean', '图标说明', 'Ý nghĩa biểu tượng', 'マークの見方'],
  allergy: ['달걀·우유·밀·견과류는 따로 표시하지 않아요. 다른 재료와 같은 조리도구를 쓸 수도 있어요. 알레르기가 있으면 주문 전에 직원에게 꼭 말해 주세요.', 'We don’t mark egg, milk, wheat or nuts, and cooking tools may be shared. If you have an allergy, tell our staff before you order.', '鸡蛋、牛奶、小麦和坚果未作标示，厨具也可能共用。如有过敏，点餐前请务必告知店员。', 'Trứng, sữa, lúa mì và các loại hạt không được đánh dấu, dụng cụ nấu có thể dùng chung. Nếu bị dị ứng, hãy báo nhân viên trước khi gọi món.', '卵・乳・小麦・ナッツ類は表示していません。調理器具を共用する場合があります。アレルギーのある方は注文前に必ずお伝えください。'],
  vegNote: ['채식은 고기와 해산물이 없다는 뜻이에요. 달걀이나 우유는 들어갈 수 있어요.', 'Dishes marked vegetarian have no meat or seafood, but may contain egg or milk.', '素食指不含肉类和海鲜，可能含鸡蛋或牛奶。', 'Món chay ở đây là món không có thịt và hải sản, nhưng có thể có trứng hoặc sữa.', '「ベジタリアン」は、肉と魚介類を使っていないという意味です。卵や乳は入ることがあります。'],
  draft: ['', 'Translated with AI. Not yet checked by a native speaker.', '译文由AI翻译，尚未经母语者确认。', 'Bản dịch bằng AI, chưa được người bản xứ kiểm tra.', 'AIによる翻訳です。ネイティブの確認はまだです。'],
  intro: ['외국인 손님용 메뉴판이에요. 손님 휴대폰 언어에 맞춰 이렇게 바뀌어요.', '', '', '', ''],
  order: ['주문은 직원에게 말씀해 주세요.', 'To order, just tell our staff.', '点餐请直接告诉店员。', 'Gọi món trực tiếp với nhân viên.', 'ご注文はスタッフにお声がけください。'],
  // 가게 데이터의 order 가 tablet, kiosk 일 때 order 대신 나온다
  orderTablet: ['주문은 테이블 태블릿으로 해 주세요. 모르시면 직원에게 물어보세요.', 'Please order on the tablet at your table. Need help? Ask our staff.', '请用桌上的平板点餐，如需帮助请询问店员。', 'Vui lòng gọi món trên máy tính bảng tại bàn. Nếu cần giúp, hãy hỏi nhân viên.', 'ご注文はテーブルのタブレットでお願いします。ご不明な点はスタッフにお尋ねください。'],
  orderKiosk: ['주문은 키오스크에서 해 주세요. 모르시면 직원에게 물어보세요.', 'Please order at the self-service kiosk. Need help? Ask our staff.', '请在自助点餐机上点餐，如需帮助请询问店员。', 'Vui lòng gọi món tại máy tự phục vụ (kiosk). Nếu cần giúp, hãy hỏi nhân viên.', 'ご注文はセルフ注文機でお願いします。ご不明な点はスタッフにお尋ねください。'],
  checkedDemo: ['사장님 확인 완료 (예시)', 'Confirmed by the owner (example)', '店主已确认（示例）', 'Chủ quán đã xác nhận (ví dụ)', '店主が確認済み（見本）'],
  makerOf: ['인천 G20 대학생 서포터즈', 'Incheon G20 university student supporters', '仁川G20大学生支持者', 'Nhóm sinh viên ủng hộ G20 Incheon', '仁川G20大学生サポーターズ'],
  contact: ['틀린 내용 알려 주기', 'Report a mistake', '内容有误请告知', 'Báo lỗi nội dung', '間違いのご連絡'],
  cheer: ['인천은 2028 G20 정상회의 유치에 도전하고 있습니다. 인천 G20 대학생 서포터즈가 응원합니다.', 'Incheon is bidding to host the 2028 G20 Summit. This menu was made by student supporters of the bid.', '仁川正在申办2028年G20峰会。本菜单由支持申办的大学生团队制作。', 'Incheon đang vận động để được tổ chức Hội nghị thượng đỉnh G20 năm 2028. Thực đơn này do nhóm sinh viên ủng hộ việc vận động thực hiện.', '仁川は2028年G20サミットの誘致に挑戦しています。このメニューは、誘致を応援する大学生サポーターズが作りました。'],
  cheerGo: ['인천시 서명 페이지에서 응원하기', 'Support the bid on Incheon City’s page', '前往仁川市签名页面支持申办', 'Ủng hộ trên trang của thành phố Incheon', '仁川市の署名ページで応援する'],
  cheerNote: ['인천시 페이지가 새 창으로 열리고, 그곳에 이름과 거주 지역을 적어요. 저희와 가게는 이 정보를 받지 않아요.', 'Incheon City’s page opens in a new window and asks for your name and area of residence. Neither we nor the restaurant receives this information.', '仁川市的页面会在新窗口打开，需填写姓名和居住地区。我们和餐厅都不会收到这些信息。', 'Trang của thành phố Incheon mở trong cửa sổ mới và hỏi tên, khu vực bạn sống. Chúng tôi và quán không nhận thông tin này. Trang có tiếng Hàn, Anh và Trung.', '仁川市のページが新しいウィンドウで開き、お名前とお住まいの地域を記入します。私たちとお店がこの情報を受け取ることはありません。ページは韓国語・英語・中国語です。'],
  counted: ['방문 수, 누른 버튼, 고른 재료를 익명으로 세요. 누구인지는 알 수 없어요. 언어와 고른 재료는 이 휴대폰에 기억해 둬요. 쿠키는 쓰지 않아요.', 'We count visits, button taps and the ingredients people choose, anonymously. We can’t tell who you are. Your language and choices are remembered on this phone. No cookies.', '我们匿名统计访问次数、按钮点击和所选食材，无法识别您的身份。语言和选择会保存在这部手机上。不使用Cookie。', 'Chúng tôi đếm ẩn danh lượt truy cập, lượt bấm nút và nguyên liệu được chọn, không biết bạn là ai. Ngôn ngữ và lựa chọn của bạn được lưu trên điện thoại này. Không dùng cookie.', '訪問数、ボタンの利用、選ばれた食材を匿名で集計しています。個人は特定できません。言語と選択内容はこのスマートフォンに保存されます。Cookieは使いません。'],
  photos: ['사진 출처', 'Photo credits', '图片来源', 'Nguồn ảnh', '写真の出典'],
  photoNote: ['사진은 참고용이고, 크기를 줄이거나 잘라 썼어요.', 'Photos are for reference. They have been resized or cropped.', '图片仅供参考，已缩小或裁剪。', 'Ảnh chỉ để tham khảo, đã được thu nhỏ hoặc cắt.', '写真はイメージです。縮小・トリミングしています。'],
  fail: ['메뉴를 불러오지 못했어요.', 'The menu didn’t load.', '菜单加载失败。', 'Không tải được thực đơn.', 'メニューを読み込めませんでした。'],
  failHelp: ['인터넷 연결을 확인하고 다시 눌러 주세요. 계속 안 되면 직원에게 종이 메뉴판을 부탁하세요.', 'Check your connection and try again, or ask our staff for the paper menu.', '请检查网络后重试，或向店员索取纸质菜单。', 'Kiểm tra mạng rồi thử lại, hoặc xin nhân viên thực đơn giấy.', '接続を確認してもう一度お試しください。紙のメニューはスタッフにお尋ねください。'],
  retry: ['다시 불러오기', 'Try again', '重试', 'Thử lại', '再読み込み'],
};
const ORDER = ['ko', 'en', 'zh', 'vi', 'ja'];
export const t = (lang, key, v) => {
  let s = T[key][ORDER.indexOf(lang)];
  if (v) for (const k in v) s = s.replace(`{${k}}`, v[k]).replace(new RegExp(`\\{${k}\\|(.*?)\\|(.*?)\\}`), v[k] === 1 ? '$1' : '$2'); // {n|dish|dishes} = 단수|복수
  return s;
};
export function pickLang(list, saved) {
  if (ORDER.includes(saved)) return saved;
  for (const l of list || []) { const b = l.toLowerCase().split('-')[0]; if (ORDER.includes(b)) return b; }
  return 'en';
}
// 범위 가격: 25,000~55,000원 · ₩25,000–55,000 · ₩25,000~55,000 · ₩25,000〜55,000
const TO = { en: '–', vi: '–', ja: '〜' };
export const won = (n, lang, max) => max ? (lang === 'ko' ? '' : '₩') + n.toLocaleString('en-US') + (TO[lang] || '~') + max.toLocaleString('en-US') + (lang === 'ko' ? '원' : '') : n === null ? t(lang, 'market') : lang === 'ko' ? n.toLocaleString('en-US') + '원' : '₩' + n.toLocaleString('en-US');
