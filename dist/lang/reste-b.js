'use strict';
// Serveurs, groupes, sondages, soundboard et messages d'erreur du modèle partagé avec le serveur.
KumoI18n.add(`
Choisis un badge de langue.|Choose a language badge.|Elige una insignia de idioma.|Выбери языковой значок.|请选择语言徽章。|言語バッジを選んでください。
Images et fichiers joints|Images and attachments|Imágenes y archivos adjuntos|Изображения и вложения|图片和附件|画像と添付ファイル
Les inscriptions sont fermées sur cet hôte.|Sign-ups are closed on this host.|Los registros están cerrados en este servidor.|Регистрация на этом сервере закрыта.|此主机已关闭注册。|このホストでは新規登録を受け付けていません。
{libelle} · option désactivée par l’administration.|{libelle} · turned off by the administration.|{libelle} · opción desactivada por la administración.|{libelle} · отключено администрацией.|{libelle} · 已被管理人员关闭。|{libelle} · 管理者により無効になっています。
Personnalisation du profil · option désactivée par l’administration.|Profile customization · turned off by the administration.|Personalización del perfil · opción desactivada por la administración.|Оформление профиля · отключено администрацией.|自定义个人资料 · 已被管理人员关闭。|プロフィールのカスタマイズ · 管理者により無効になっています。
Envoi suspendu temporairement. Réessaie dans {n} min.|You can’t send messages for now. Try again in {n} min.|No puedes enviar mensajes por ahora. Vuelve a intentarlo en {n} min.|Отправка временно приостановлена. Попробуй через {n} мин.|你暂时无法发送消息，请在 {n} 分钟后重试。|一時的に送信できません。{n} 分後にもう一度お試しください。
Envoi suspendu temporairement. Ta bulle attendra un peu.|You can’t post for now. Your bubble will have to wait a little.|No puedes publicar por ahora. Tu burbuja tendrá que esperar un poco.|Отправка временно приостановлена. Облачку придётся немного подождать.|你暂时无法发布，气泡需要稍等一下。|一時的に投稿できません。吹き出しは少し待ってください。
Cet espace a été placé en lecture seule par l’administration.|The administration made this space read-only.|La administración ha puesto este espacio en solo lectura.|Администрация оставила здесь только чтение.|管理人员已将此空间设为只读。|管理者がこのスペースを閲覧のみに設定しました。
Mode lent de cet espace · réessaie dans {n} s.|Slow mode in this space · try again in {n} s.|Modo lento en este espacio · vuelve a intentarlo en {n} s.|Медленный режим · попробуй через {n} с.|此空间已开启慢速模式 · 请在 {n} 秒后重试。|このスペースは低速モードです · {n} 秒後にもう一度お試しください。
Mode lent · réessaie dans {n} s.|Slow mode · try again in {n} s.|Modo lento · vuelve a intentarlo en {n} s.|Медленный режим · попробуй через {n} с.|慢速模式 · 请在 {n} 秒后重试。|低速モード · {n} 秒後にもう一度お試しください。
Image trop lourde ou format invalide.|The image is too large or its format isn’t supported.|La imagen pesa demasiado o su formato no es válido.|Слишком большое изображение или неподходящий формат.|图片过大或格式无效。|画像が大きすぎるか、形式が正しくありません。
Pronoms trop longs.|Those pronouns are too long.|Los pronombres son demasiado largos.|Слишком длинные местоимения.|人称代词过长。|代名詞が長すぎます。
Délai non pris en charge.|This delay isn’t supported.|Este intervalo no es compatible.|Такая задержка не поддерживается.|不支持此间隔。|この間隔には対応していません。
Nom de serveur invalide.|Invalid server name.|Nombre de servidor no válido.|Недопустимое название сервера.|服务器名称无效。|サーバー名が正しくありません。
ancien propriétaire|former owner|antiguo propietario|прежний владелец|前所有者|以前のオーナー
Aucun code à révoquer.|There is no code to revoke.|No hay ningún código que revocar.|Нет кода, который можно отозвать.|没有可撤销的邀请码。|取り消せるコードはありません。
Le rôle de fondateur ne se transmet pas.|The founder role can’t be passed on.|El rol de fundador no se puede ceder.|Роль основателя нельзя передать.|创始人身份不可转让。|創設者の役割は譲渡できません。
Durée non prise en charge.|This duration isn’t supported.|Esta duración no es compatible.|Такая длительность не поддерживается.|不支持此时长。|この期間には対応していません。
Commande invalide.|Invalid command.|Comando no válido.|Недопустимая команда.|命令无效。|コマンドが正しくありません。
Indique on ou off.|Enter on or off.|Indica on u off.|Укажи on или off.|请输入 on 或 off。|on か off を入力してください。
Règle inconnue.|Unknown rule.|Regla desconocida.|Неизвестное правило.|未知规则。|不明なルールです。
Durée en secondes · {liste}|Duration in seconds · {liste}|Duración en segundos · {liste}|Длительность в секундах · {liste}|时长（秒）· {liste}|秒数 · {liste}
Mode lent global|Global slow mode|Modo lento global|Общий медленный режим|全局慢速模式|全体の低速モード
Choisis une clé de règle individuelle.|Choose an individual rule key.|Elige la clave de una regla individual.|Выбери ключ индивидуального правила.|请选择单项规则的键名。|個別ルールのキーを選んでください。
Durée en minutes · 0, 10, 60, 1440 ou 10080|Duration in minutes · 0, 10, 60, 1440 or 10080|Duración en minutos · 0, 10, 60, 1440 o 10080|Длительность в минутах · 0, 10, 60, 1440 или 10080|时长（分钟）· 0、10、60、1440 或 10080|分数 · 0、10、60、1440、10080 のいずれか
Tu pourras inviter des amis dès qu’ils auront accepté ta demande.|You can invite friends once they accept your request.|Podrás invitar a tus amigos cuando acepten tu solicitud.|Пригласить друзей можно, когда они примут твою заявку.|好友接受请求后，你就可以邀请他们。|フレンド申請が承認されると招待できるようになります。
Nom du groupe|Group name|Nombre del grupo|Название группы|群组名称|グループ名
Ex. Les noctambules|E.g. Night owls|Ej. Los noctámbulos|Напр. Полуночники|例如：夜猫子|例：夜ふかし組
Seuls les membres ont accès à la discussion. Les groupes ne sont pas chiffrés de bout en bout.|Only members can see the conversation. Groups are not end-to-end encrypted.|Solo los miembros ven la conversación. Los grupos no tienen cifrado de extremo a extremo.|Беседу видят только участники. В группах нет сквозного шифрования.|只有成员可以查看对话。群组未采用端到端加密。|会話を見られるのはメンバーだけです。グループはエンドツーエンドで暗号化されません。
Créer le groupe|Create group|Crear el grupo|Создать группу|创建群组|グループを作成
Aucun autre ami à inviter pour le moment.|No other friends to invite right now.|No hay más amigos que invitar por ahora.|Сейчас больше некого пригласить.|暂无其他可邀请的好友。|今のところ、ほかに招待できるフレンドはいません。
Ajouter des membres|Add members|Añadir miembros|Добавить участников|添加成员|メンバーを追加
Les personnes choisies rejoindront le groupe immédiatement et verront tout son historique.|The people you pick will join the group right away and see its full history.|Las personas elegidas entrarán en el grupo al instante y verán todo su historial.|Выбранные люди сразу попадут в группу и увидят всю историю.|所选成员会立即加入群组，并能查看全部历史记录。|選んだ人はすぐにグループに参加し、すべての履歴を見られます。
Sélectionne au moins un ami.|Select at least one friend.|Selecciona al menos un amigo.|Выбери хотя бы одного друга.|请至少选择一位好友。|フレンドを 1 人以上選んでください。
Membre ajouté.|Member added.|Miembro añadido.|Участник добавлен.|已添加成员。|メンバーを追加しました。
Membres ajoutés.|Members added.|Miembros añadidos.|Участники добавлены.|已添加成员。|メンバーを追加しました。
{n} membre|{n} member|{n} miembro|Участников: {n}|{n} 名成员|メンバー {n} 人
{n} membres|{n} members|{n} miembros|Участников: {n}|{n} 名成员|メンバー {n} 人
Retirer {name}|Remove {name}|Quitar a {name}|Удалить {name}|移除 {name}|{name} を外す
Retirer {name} ?|Remove {name}?|¿Quitar a {name}?|Удалить {name}?|移除 {name}？|{name} を外しますか？
Quitter le groupe|Leave group|Salir del grupo|Выйти из группы|退出群组|グループを退出
Supprimer « {name} » ?|Delete “{name}”?|¿Eliminar «{name}»?|Удалить «{name}»?|删除“{name}”？|「{name}」を削除しますか？
Le salon et ses messages seront définitivement supprimés pour tous les membres.|The channel and its messages will be permanently deleted for everyone.|El canal y sus mensajes se eliminarán para siempre para todos los miembros.|Канал и его сообщения будут навсегда удалены для всех участников.|该频道及其消息将对所有成员永久删除。|チャンネルとそのメッセージは、全メンバーから完全に削除されます。
Cette personne perdra l’accès au groupe. Ses messages resteront visibles.|This person will lose access to the group. Their messages will stay visible.|Esta persona perderá el acceso al grupo. Sus mensajes seguirán visibles.|Этот человек потеряет доступ к группе. Его сообщения останутся.|此人将无法再访问群组，其消息仍会保留。|この人はグループを見られなくなります。メッセージは残ります。
Quitter « {name} » ?|Leave “{name}”?|¿Salir de «{name}»?|Выйти из «{name}»?|退出“{name}”？|「{name}」から退出しますか？
Tu es le dernier membre. Le groupe et tout son historique seront définitivement supprimés.|You are the last member. The group and its whole history will be permanently deleted.|Eres el último miembro. El grupo y todo su historial se eliminarán para siempre.|Кроме тебя, участников не осталось. Группа и вся её история будут удалены навсегда.|你是最后一名成员。群组及其全部历史记录将被永久删除。|あなたが最後のメンバーです。グループとすべての履歴が完全に削除されます。
Tu es le dernier membre. Le serveur et tout son historique seront définitivement supprimés.|You are the last member. The server and its whole history will be permanently deleted.|Eres el último miembro. El servidor y todo su historial se eliminarán para siempre.|Кроме тебя, участников не осталось. Сервер и вся его история будут удалены навсегда.|你是最后一名成员。服务器及其全部历史记录将被永久删除。|あなたが最後のメンバーです。サーバーとすべての履歴が完全に削除されます。
Tu perdras l’accès au groupe. Tes messages resteront visibles.|You will lose access to the group. Your messages will stay visible.|Perderás el acceso al grupo. Tus mensajes seguirán visibles.|Группа станет тебе недоступна. Твои сообщения останутся.|你将无法再访问群组，你的消息仍会保留。|グループを見られなくなります。あなたのメッセージは残ります。
Tu perdras l’accès au serveur. Tes messages resteront visibles.|You will lose access to the server. Your messages will stay visible.|Perderás el acceso al servidor. Tus mensajes seguirán visibles.|Сервер станет тебе недоступен. Твои сообщения останутся.|你将无法再访问服务器，你的消息仍会保留。|サーバーを見られなくなります。あなたのメッセージは残ります。
Créer un sondage|Create a poll|Crear una encuesta|Создать опрос|创建投票|投票を作成
Question|Question|Pregunta|Вопрос|问题|質問
Quand est-ce qu’on se retrouve ?|When shall we meet up?|¿Cuándo quedamos?|Когда встречаемся?|我们什么时候见面？|いつ集まる？
Proposer les 7 prochains jours|Suggest the next 7 days|Proponer los próximos 7 días|Предложить ближайшие 7 дней|列出未来 7 天|今後 7 日間を候補にする
Ajouter un choix|Add an option|Añadir una opción|Добавить вариант|添加选项|選択肢を追加
Autoriser plusieurs réponses|Allow multiple answers|Permitir varias respuestas|Разрешить несколько ответов|允许多选|複数回答を許可
Les membres peuvent voir les votes et changer leur réponse jusqu’à la clôture.|Members can see the votes and change their answer until the poll closes.|Los miembros pueden ver los votos y cambiar su respuesta hasta el cierre.|Участники видят голоса и могут менять ответ, пока опрос открыт.|投票结束前，成员可以查看票数并更改选择。|投票が終了するまで、メンバーは票を見たり回答を変えたりできます。
Quels jours es-tu disponible ?|Which days are you free?|¿Qué días puedes?|В какие дни тебе удобно?|你哪几天有空？|都合のいい日はいつ？
Retirer le choix|Remove option|Quitar la opción|Убрать вариант|移除选项|選択肢を削除
Retirer le choix {n}|Remove option {n}|Quitar la opción {n}|Убрать вариант {n}|移除选项 {n}|選択肢 {n} を削除
Choix {n}|Option {n}|Opción {n}|Вариант {n}|选项 {n}|選択肢 {n}
Sondage terminé|Poll closed|Encuesta terminada|Опрос завершён|投票已结束|投票は終了しました
Choix multiples|Multiple choice|Varias respuestas|Несколько ответов|多选|複数選択
Choix unique|Single choice|Una sola respuesta|Один ответ|单选|1 つだけ選択
Aucun vote|No votes|Sin votos|Нет голосов|暂无投票|投票なし
Choix en commun|Works for everyone|Opciones en común|Подходит всем|共同选择|全員が選んだもの
Clore le sondage|Close poll|Cerrar la encuesta|Завершить опрос|结束投票|投票を終了
Clore le sondage ?|Close the poll?|¿Cerrar la encuesta?|Завершить опрос?|结束投票？|投票を終了しますか？
Clore|Close poll|Cerrar|Завершить|结束|終了
Les résultats seront définitifs et resteront visibles ici.|The results will be final and stay visible here.|Los resultados serán definitivos y seguirán visibles aquí.|Результаты станут окончательными и останутся здесь.|结果将无法再更改，并会继续显示在这里。|結果は確定し、ここに表示され続けます。
Sondage|Poll|Encuesta|Опрос|投票|投票
Voir le détail des votes|See who voted|Ver el detalle de los votos|Кто как проголосовал|查看投票详情|投票の内訳を見る
Détail des votes|Vote details|Detalle de los votos|Подробности голосования|投票详情|投票の内訳
{n} participant|{n} participant|{n} participante|Участников: {n}|{n} 人参与|参加者 {n} 人
{n} participants|{n} participants|{n} participantes|Участников: {n}|{n} 人参与|参加者 {n} 人
Fichier joint invalide.|Invalid attachment.|Archivo adjunto no válido.|Недопустимое вложение.|附件无效。|添付ファイルが正しくありません。
GIF indisponible.|This GIF isn’t available.|Este GIF no está disponible.|GIF недоступен.|GIF 不可用。|この GIF は利用できません。
Émoji indisponible.|This emoji isn’t available.|Este emoji no está disponible.|Эмодзи недоступен.|表情不可用。|この絵文字は利用できません。
Trop d’émojis différents dans ce message.|This message has too many different emoji.|Hay demasiados emojis distintos en este mensaje.|В сообщении слишком много разных эмодзи.|此消息中的不同表情过多。|このメッセージには絵文字の種類が多すぎます。
Sticker indisponible.|This sticker isn’t available.|Este sticker no está disponible.|Стикер недоступен.|贴纸不可用。|このステッカーは利用できません。
Envoie ces éléments séparément.|Send these items separately.|Envía estos elementos por separado.|Отправь это отдельными сообщениями.|请分开发送这些内容。|これらは別々に送信してください。
Contenu non chiffré refusé.|Unencrypted content was refused.|Se ha rechazado contenido sin cifrar.|Незашифрованное содержимое отклонено.|未加密的内容已被拒绝。|暗号化されていない内容は拒否されました。
Favori invalide.|Invalid favorite.|Favorito no válido.|Недопустимый элемент избранного.|收藏无效。|お気に入りが正しくありません。
Droit de gérer les émojis requis.|You need permission to manage emoji.|Necesitas permiso para gestionar los emojis.|Нужно право управлять эмодзи.|你需要管理表情的权限。|絵文字を管理する権限が必要です。
Type inconnu.|Unknown type.|Tipo desconocido.|Неизвестный тип.|未知类型。|不明な種類です。
Cet élément a déjà été supprimé.|This item has already been deleted.|Este elemento ya se ha eliminado.|Это уже удалено.|该内容已被删除。|この項目はすでに削除されています。
Un fil part d’un message de salon.|A thread has to start from a channel message.|Un hilo empieza en un mensaje de un canal.|Ветку можно начать только от сообщения в канале.|子话题只能从频道消息开始。|スレッドはチャンネルのメッセージから始めます。
Ce message a déjà un fil.|This message already has a thread.|Este mensaje ya tiene un hilo.|У этого сообщения уже есть ветка.|此消息已有子话题。|このメッセージにはすでにスレッドがあります。
Ce salon a trop de fils. Supprimes-en un.|This channel has too many threads. Delete one first.|Este canal tiene demasiados hilos. Elimina uno.|В канале слишком много веток. Удали одну из них.|此频道的子话题过多，请先删除一个。|このチャンネルにはスレッドが多すぎます。1 つ削除してください。
Choisis un pseudo de 2 à 24 caractères, sans espaces.|Choose a username of 2 to 24 characters, without spaces.|Elige un nombre de usuario de 2 a 24 caracteres, sin espacios.|Выбери имя от 2 до 24 символов, без пробелов.|请选择 2 至 24 个字符的用户名，不含空格。|2〜24 文字、スペースなしのユーザー名を選んでください。
Fil supprimé|Thread deleted|Hilo eliminado|Ветка удалена|子话题已删除|スレッドを削除
Émoji ou sticker ajouté|Emoji or sticker added|Emoji o sticker añadido|Добавлен эмодзи или стикер|已添加表情或贴纸|絵文字またはステッカーを追加
Émoji ou sticker renommé|Emoji or sticker renamed|Emoji o sticker renombrado|Переименован эмодзи или стикер|已重命名表情或贴纸|絵文字またはステッカーの名前を変更
Émoji ou sticker supprimé|Emoji or sticker deleted|Emoji o sticker eliminado|Удалён эмодзи или стикер|已删除表情或贴纸|絵文字またはステッカーを削除
Aucun rôle|No role|Ningún rol|Без ролей|无身份组|ロールなし
Micro autorisé|Mic allowed|Micrófono permitido|Микрофон разрешён|麦克风已允许|マイクを許可
Écoute bloqué|Listening blocked|Escucha bloqueada|Прослушивание заблокировано|收听已禁止|音声の受信をブロック
Écoute autorisé|Listening allowed|Escucha permitida|Прослушивание разрешено|收听已允许|音声の受信を許可
Tes rôles ne permettent pas cette action dans ce salon.|Your roles don’t allow this in this channel.|Tus roles no permiten esta acción en este canal.|Твои роли не позволяют делать это в этом канале.|你的身份组无权在此频道执行该操作。|あなたのロールでは、このチャンネルでこの操作はできません。
Sélectionne uniquement des amis.|Select friends only.|Selecciona solo amigos.|Выбирать можно только друзей.|只能选择好友。|選べるのはフレンドだけです。
Écriture suspendue par les administrateurs de ce serveur.|This server’s administrators have paused messages.|Los administradores de este servidor han suspendido los mensajes.|Администраторы сервера приостановили отправку сообщений.|此服务器的管理者已暂停发言。|このサーバーの管理者が書き込みを停止しています。
Cette exclusion n’est plus active.|This removal is no longer in effect.|Esta expulsión ya no está activa.|Это исключение уже снято.|此移除限制已失效。|この追放はすでに解除されています。
Tu ne peux pas t’ajouter toi-même.|You can’t add yourself.|No puedes añadirte a ti mismo.|Нельзя добавить самого себя.|你不能添加自己。|自分自身は追加できません。
Cette personne ne reçoit pas de demandes d’amis.|This person isn’t accepting friend requests.|Esta persona no acepta solicitudes de amistad.|Этот человек не принимает заявки в друзья.|此人不接受好友请求。|この人はフレンド申請を受け付けていません。
Vous êtes déjà amis.|You’re already friends.|Ya sois amigos.|Вы уже друзья.|你们已经是好友了。|すでにフレンドです。
Tu as déjà reçu une demande de cette personne.|This person has already sent you a request.|Esta persona ya te ha enviado una solicitud.|Этот человек уже отправил тебе заявку.|此人已向你发送请求。|この人からすでに申請が届いています。
Demande déjà envoyée.|Request already sent.|La solicitud ya está enviada.|Заявка уже отправлена.|请求已发送过。|申請はすでに送信済みです。
Cette demande n’existe plus.|This request no longer exists.|Esta solicitud ya no existe.|Этой заявки больше нет.|此请求已不存在。|この申請はもうありません。
Conversation introuvable.|Conversation not found.|No se encuentra la conversación.|Беседа не найдена.|找不到该对话。|会話が見つかりません。
Le choix a changé. Rouvre la conversation.|The choice has changed. Reopen the conversation.|La elección ha cambiado. Vuelve a abrir la conversación.|Выбор изменился. Открой беседу заново.|选择已更改，请重新打开对话。|選択が変わりました。会話を開き直してください。
Ton ami doit aussi donner son accord.|Your friend has to agree too.|Tu amigo también tiene que aceptar.|Друг тоже должен согласиться.|还需要你的好友同意。|フレンドの同意も必要です。
Le mode a changé. Vérifie le chiffrement avant d’envoyer.|The mode has changed. Check the encryption before sending.|El modo ha cambiado. Comprueba el cifrado antes de enviar.|Режим изменился. Проверь шифрование перед отправкой.|模式已更改，请在发送前检查加密状态。|モードが変わりました。送信前に暗号化を確認してください。
Réponse introuvable.|The message you’re replying to wasn’t found.|No se encuentra el mensaje al que respondes.|Сообщение, на которое ты отвечаешь, не найдено.|找不到你要回复的消息。|返信先のメッセージが見つかりません。
Un sondage publié ne peut plus être modifié.|A published poll can’t be edited.|Una encuesta publicada ya no se puede modificar.|Опубликованный опрос нельзя изменить.|已发布的投票无法修改。|公開した投票は編集できません。
Vérifie ton pseudo et ton statut.|Check your username and status.|Comprueba tu nombre de usuario y tu estado.|Проверь имя и статус.|请检查用户名和状态。|ユーザー名とステータスを確認してください。
Le statut Travail est réservé à l’administration.|The “Working” status is for administrators only.|El estado «Trabajando» está reservado a la administración.|Статус «За работой» доступен только администрации.|“工作中”状态仅限管理人员使用。|「作業中」ステータスは管理者専用です。
Choisis une image ou garde les initiales.|Choose an image or keep the initials.|Elige una imagen o conserva las iniciales.|Выбери изображение или оставь инициалы.|请选择图片或保留首字母。|画像を選ぶか、頭文字のままにしてください。
Droit d’invitation requis.|You need permission to invite people.|Necesitas permiso para invitar.|Нужно право приглашать участников.|你需要邀请权限。|招待する権限が必要です。
Seul le propriétaire peut réadmettre une personne exclue.|Only the owner can let a removed person back in.|Solo el propietario puede readmitir a una persona expulsada.|Вернуть исключённого человека может только владелец.|只有所有者可以重新接纳被移除的人。|追放された人を戻せるのはオーナーだけです。
Administration requise.|You need to be an administrator.|Tienes que ser administrador.|Нужны права администратора.|需要管理者权限。|管理者権限が必要です。
Administration du serveur requise.|You need to be an administrator of this server.|Tienes que ser administrador de este servidor.|Нужны права администратора этого сервера.|需要此服务器的管理者权限。|このサーバーの管理者権限が必要です。
Indique un nom et conserve les initiales ou une image.|Enter a name and keep the initials or an image.|Indica un nombre y conserva las iniciales o una imagen.|Укажи название и оставь инициалы или изображение.|请输入名称，并保留首字母或图片。|名前を入力し、頭文字か画像を残してください。
Seul le propriétaire peut modifier l’image.|Only the owner can change the image.|Solo el propietario puede cambiar la imagen.|Изменить изображение может только владелец.|只有所有者可以更换图片。|画像を変更できるのはオーナーだけです。
Décor indisponible.|This style isn’t available.|Este estilo no está disponible.|Это оформление недоступно.|此样式不可用。|この装飾は利用できません。
Tu ne peux pas quitter ton serveur personnel.|You can’t leave your personal server.|No puedes salir de tu servidor personal.|Нельзя выйти из личного сервера.|你不能退出自己的个人服务器。|個人サーバーからは退出できません。
La liste des membres a changé. Annule puis réessaie.|The member list has changed. Cancel and try again.|La lista de miembros ha cambiado. Cancela y vuelve a intentarlo.|Список участников изменился. Нажми «Отмена» и попробуй снова.|成员列表已更改，请取消后重试。|メンバー一覧が変わりました。キャンセルしてやり直してください。
Ce salon a été supprimé.|This channel was deleted.|Este canal se ha eliminado.|Этот канал удалён.|此频道已被删除。|このチャンネルは削除されました。
Les sondages sont réservés aux groupes et aux salons textuels.|Polls only work in groups and text channels.|Las encuestas solo están disponibles en grupos y canales de texto.|Опросы доступны только в группах и текстовых каналах.|投票仅适用于群组和文字频道。|投票はグループとテキストチャンネルでのみ使えます。
Saisis une question et 2 à 8 réponses.|Enter a question and 2 to 8 answers.|Escribe una pregunta y de 2 a 8 respuestas.|Введи вопрос и от 2 до 8 ответов.|请输入一个问题和 2 至 8 个选项。|質問と 2〜8 個の回答を入力してください。
Choisis des réponses distinctes.|Each answer has to be different.|Las respuestas tienen que ser distintas.|Ответы не должны повторяться.|各选项不能相同。|回答はそれぞれ別の内容にしてください。
Sondage inaccessible.|This poll isn’t available.|No se puede acceder a la encuesta.|Опрос недоступен.|无法访问此投票。|この投票は利用できません。
Ce sondage est terminé.|This poll has closed.|Esta encuesta ha terminado.|Этот опрос завершён.|此投票已结束。|この投票は終了しました。
Seuls l’auteur ou le propriétaire peuvent clore ce sondage.|Only the author or the owner can close this poll.|Solo el autor o el propietario pueden cerrar esta encuesta.|Завершить опрос может только автор или владелец.|只有发起人或所有者可以结束此投票。|この投票を終了できるのは作成者かオーナーだけです。
Ta bulle est trop longue.|Your bubble is too long.|Tu burbuja es demasiado larga.|Слишком длинный текст в облачке.|你的气泡内容过长。|吹き出しの文章が長すぎます。
Indique un nom de jeu plus court.|Enter a shorter game name.|Indica un nombre de juego más corto.|Укажи название игры покороче.|请输入更短的游戏名称。|もっと短いゲーム名を入力してください。
Ce profil n’est pas accessible.|This profile isn’t available.|No se puede acceder a este perfil.|Этот профиль недоступен.|无法访问此个人资料。|このプロフィールは表示できません。
Choisis un extrait de 0,1 à 5 secondes.|Choose a clip of 0.1 to 5 seconds.|Elige un fragmento de 0,1 a 5 segundos.|Выбери отрывок от 0,1 до 5 секунд.|请选择 0.1 至 5 秒的片段。|0.1〜5 秒の範囲を選んでください。
Le son est silencieux ou trop faible.|The sound is silent or too quiet.|El sonido está en silencio o es demasiado bajo.|Звука нет или он слишком тихий.|该音效没有声音或音量过低。|音がないか、小さすぎます。
Son indisponible.|This sound isn’t available.|Este sonido no está disponible.|Звук недоступен.|此音效不可用。|このサウンドは利用できません。
Limite de {n} sons atteinte.|Limit of {n} sounds reached.|Límite de {n} sonidos alcanzado.|Достигнут предел звуков: {n}.|已达到 {n} 个音效的上限。|サウンドの上限（{n} 個）に達しました。
Choisis un nom unique de 1 à 24 caractères.|Choose a unique name of 1 to 24 characters.|Elige un nombre único de 1 a 24 caracteres.|Выбери уникальное название от 1 до 24 символов.|请选择 1 至 24 个字符的唯一名称。|1〜24 文字の重複しない名前を選んでください。
Active le son puis réessaie.|Turn sound on and try again.|Activa el sonido y vuelve a intentarlo.|Включи звук и попробуй снова.|请开启声音后重试。|音声をオンにして、もう一度お試しください。
Rejoins le vocal de ce serveur.|Join a voice channel on this server.|Únete a un canal de voz de este servidor.|Зайди в голосовой канал этого сервера.|请先加入此服务器的语音频道。|このサーバーのボイスチャンネルに参加してください。
Diffusion impossible en sourdine ou avec le micro coupé.|You can’t play sounds while muted or deafened.|No puedes reproducir sonidos con el micrófono o el sonido desactivados.|Нельзя включать звуки, когда микрофон или звук выключен.|麦克风静音或关闭声音时无法播放音效。|マイクまたは音声がオフのときは再生できません。
Attends quelques secondes avant de rejouer.|Wait a few seconds before playing another sound.|Espera unos segundos antes de reproducir otro sonido.|Подожди несколько секунд, прежде чем включать звук снова.|请等待几秒后再播放。|次の再生まで数秒お待ちください。
Audio indisponible sur cet appareil.|Audio isn’t available on this device.|El audio no está disponible en este dispositivo.|Звук недоступен на этом устройстве.|此设备无法播放音频。|この端末では音声を使えません。
Audio indisponible.|Audio isn’t available.|El audio no está disponible.|Звук недоступен.|音频不可用。|音声を使えません。
Fichier vide ou supérieur à 8 Mo.|The file is empty or larger than 8 MB.|El archivo está vacío o supera los 8 MB.|Файл пустой или больше 8 МБ.|文件为空或超过 8 MB。|ファイルが空か、8 MB を超えています。
Format illisible. Essaie un MP4, M4A, MP3 ou WAV contenant du son.|This format can’t be read. Try an MP4, M4A, MP3 or WAV file with sound.|No se puede leer el formato. Prueba con un MP4, M4A, MP3 o WAV que tenga sonido.|Не удалось прочитать формат. Попробуй MP4, M4A, MP3 или WAV со звуком.|无法读取此格式。请尝试含有声音的 MP4、M4A、MP3 或 WAV 文件。|この形式は読み込めません。音声を含む MP4、M4A、MP3、WAV をお試しください。
Choisis un fichier de 0,1 à 60 secondes.|Choose a file between 0.1 and 60 seconds long.|Elige un archivo de 0,1 a 60 segundos.|Выбери файл длиной от 0,1 до 60 секунд.|请选择 0.1 至 60 秒的文件。|0.1〜60 秒のファイルを選んでください。
Piste audio illisible ou trop longue. Essaie un autre encodage.|The audio track is too long or can’t be read. Try another encoding.|La pista de audio es demasiado larga o no se puede leer. Prueba con otra codificación.|Звуковая дорожка слишком длинная или не читается. Попробуй другую кодировку.|音轨过长或无法读取，请尝试其他编码。|音声トラックが長すぎるか、読み込めません。別の形式でお試しください。
Sélectionne au moins 0,1 seconde de son.|Select at least 0.1 seconds of sound.|Selecciona al menos 0,1 segundos de sonido.|Выбери хотя бы 0,1 секунды звука.|请至少选择 0.1 秒的声音。|0.1 秒以上の範囲を選んでください。
Importer un son|Import a sound|Importar un sonido|Добавить звук|导入音效|サウンドを追加
Tous les membres de « {name} » auront accès à cet extrait.|Everyone in “{name}” will be able to use this clip.|Todos los miembros de «{name}» podrán usar este fragmento.|Этот отрывок будет доступен всем участникам «{name}».|“{name}”的所有成员都可以使用此片段。|「{name}」の全メンバーがこの音源を使えます。
Ce son personnel sera accessible dans tes vocaux. Seuls les participants l’entendront quand tu le diffuseras.|You can use this personal sound in any voice channel you join. Only the people there will hear it when you play it.|Podrás usar este sonido personal en tus canales de voz. Solo lo oirán los participantes cuando lo reproduzcas.|Этот личный звук будет доступен тебе в голосовых каналах. Его услышат только участники разговора, когда ты его включишь.|你可以在加入的语音频道中使用此个人音效。只有频道内的参与者会在你播放时听到。|この個人用サウンドは、参加中のボイスチャンネルで使えます。再生したときに聞こえるのは参加者だけです。
Nom du son|Sound name|Nombre del sonido|Название звука|音效名称|サウンド名
Ex. Applaudissements|E.g. Applause|Ej. Aplausos|Напр. Аплодисменты|例如：掌声|例：拍手
Fichier audio ou MP4|Audio or MP4 file|Archivo de audio o MP4|Аудиофайл или MP4|音频或 MP4 文件|音声または MP4 ファイル
8 Mo et 1 minute maximum · Extrait de 5 secondes maximum|Up to 8 MB and 1 minute · Clip of up to 5 seconds|Máximo 8 MB y 1 minuto · Fragmento de 5 segundos como máximo|До 8 МБ и 1 минуты · Отрывок до 5 секунд|最大 8 MB、1 分钟 · 片段最长 5 秒|8 MB・1 分まで · 切り抜きは 5 秒まで
Début|Start|Inicio|Начало|开始|開始位置
{n} s|{n} s|{n} s|{n} с|{n} 秒|{n} 秒
Écouter sur cet appareil|Listen on this device|Escuchar en este dispositivo|Прослушать на этом устройстве|在此设备上试听|この端末で試聴
Lecture de la piste audio…|Reading the audio track…|Leyendo la pista de audio…|Читаем звуковую дорожку…|正在读取音轨…|音声トラックを読み込み中…
Autorise la lecture audio pour continuer.|Allow audio playback to continue.|Permite la reproducción de audio para continuar.|Разреши воспроизведение звука, чтобы продолжить.|请允许播放音频以继续。|続けるには音声の再生を許可してください。
Mes sons|My sounds|Mis sonidos|Мои звуки|我的音效|自分のサウンド
Diffuser dans le vocal|Play in voice|Reproducir en el canal de voz|Включить в голосовом канале|在语音频道播放|ボイスチャンネルで再生
Écouter seul|Listen privately|Escuchar a solas|Прослушать только для себя|仅自己试听|自分だけで聴く
Pré-écouter {name}|Preview {name}|Escuchar antes {name}|Прослушать {name}|试听 {name}|{name} を試聴
Aucun son pour le moment.|No sounds yet.|Aún no hay sonidos.|Пока нет звуков.|暂无音效。|サウンドはまだありません。
Clique sur un son pour le diffuser dans le vocal de « {name} ». Le casque permet une écoute privée.|Click a sound to play it in voice on “{name}”. Use the headphones to listen privately.|Haz clic en un sonido para reproducirlo en el canal de voz de «{name}». Con los auriculares lo escuchas a solas.|Нажми на звук, чтобы включить его в голосовом канале «{name}». Кнопка с наушниками включает звук только для тебя.|点击音效即可在“{name}”的语音频道中播放。点击耳机图标可仅自己试听。|サウンドをクリックすると「{name}」のボイスチャンネルで再生します。ヘッドホンのボタンなら自分だけで聴けます。
Rejoins un vocal de « {name} » pour diffuser. Le casque permet une écoute privée.|Join a voice channel on “{name}” to play sounds. Use the headphones to listen privately.|Únete a un canal de voz de «{name}» para reproducir sonidos. Con los auriculares los escuchas a solas.|Зайди в голосовой канал «{name}», чтобы включать звуки. Кнопка с наушниками включает звук только для тебя.|加入“{name}”的语音频道即可播放。点击耳机图标可仅自己试听。|再生するには「{name}」のボイスチャンネルに参加してください。ヘッドホンのボタンなら自分だけで聴けます。
Volume des sons|Sound volume|Volumen de los sonidos|Громкость звуков|音效音量|サウンドの音量
Volume des sons pour moi|Sound volume for me|Volumen de los sonidos para mí|Громкость звуков для меня|我的音效音量|自分に聞こえるサウンドの音量
Arrêter pour moi|Stop for me|Detener para mí|Остановить для меня|仅为我停止|自分の再生を停止
Confirmer la suppression de {name}|Confirm deletion of {name}|Confirmar la eliminación de {name}|Подтвердить удаление {name}|确认删除 {name}|{name} の削除を確定
Diffusion|Playing|Reproduciendo|Воспроизведение|正在播放|再生中
Partir de zéro|Start from scratch|Empezar de cero|Начать с нуля|从零开始|ゼロから作る
Jeux vidéo|Gaming|Videojuegos|Видеоигры|电子游戏|ゲーム
Études|Study|Estudios|Учёба|学习|勉強
Entre amis|Friends|Entre amigos|Для друзей|好友聚会|友だち同士
Club|Club|Club|Клуб|社团|サークル
Création|Art|Creación|Творчество|创作|創作
L’image du serveur est invalide ou trop lourde.|The server image is invalid or too large.|La imagen del servidor no es válida o pesa demasiado.|Изображение сервера не подходит или слишком большое.|服务器图片无效或过大。|サーバーの画像が無効か、大きすぎます。
Choisis un modèle et un public valides.|Choose a valid template and audience.|Elige una plantilla y un público válidos.|Выбери подходящий шаблон и аудиторию.|请选择有效的模板和对象。|有効なテンプレートと対象を選んでください。
Cet identifiant de serveur est indisponible.|This server ID isn’t available.|Este identificador de servidor no está disponible.|Этот идентификатор сервера недоступен.|此服务器 ID 不可用。|このサーバー ID は使用できません。
Choisis un nom de 1 à 32 caractères.|Choose a name of 1 to 32 characters.|Elige un nombre de 1 a 32 caracteres.|Выбери название от 1 до 32 символов.|请选择 1 至 32 个字符的名称。|1〜32 文字の名前を選んでください。
Ce rôle n’existe plus.|This role no longer exists.|Este rol ya no existe.|Этой роли больше нет.|此身份组已不存在。|このロールはもうありません。
Vérifie les permissions choisies.|Check the permissions you picked.|Comprueba los permisos elegidos.|Проверь выбранные права.|请检查所选权限。|選んだ権限を確認してください。
Informations|Information|Información|Информация|信息|お知らせ
Salons textuels|Text channels|Canales de texto|Текстовые каналы|文字频道|テキストチャンネル
Salons vocaux|Voice channels|Canales de voz|Голосовые каналы|语音频道|ボイスチャンネル
Couleur invalide.|Invalid color.|Color no válido.|Недопустимый цвет.|颜色无效。|色が正しくありません。
Type de salon inconnu.|Unknown channel type.|Tipo de canal desconocido.|Неизвестный тип канала.|未知频道类型。|不明なチャンネルの種類です。
Cette catégorie n’existe plus.|This category no longer exists.|Esta categoría ya no existe.|Этой категории больше нет.|此类别已不存在。|このカテゴリーはもうありません。
Déplace d’abord les salons de cette catégorie.|Move this category’s channels first.|Mueve primero los canales de esta categoría.|Сначала перемести каналы из этой категории.|请先移走此类别中的频道。|先にこのカテゴリーのチャンネルを移動してください。
Déplacement impossible.|This can’t be moved.|No se puede mover.|Переместить не получится.|无法移动。|移動できません。
Limite de 40 catégories atteinte.|Limit of 40 categories reached.|Límite de 40 categorías alcanzado.|Достигнут предел: 40 категорий.|已达到 40 个类别的上限。|カテゴリーの上限（40 個）に達しました。
Ce membre est protégé ou absent.|This member is protected or no longer here.|Este miembro está protegido o ya no está.|Этот участник защищён или уже вышел.|该成员受到保护或已不在此处。|このメンバーは保護されているか、もういません。
Restriction vocale invalide.|Invalid voice restriction.|Restricción de voz no válida.|Недопустимое ограничение голоса.|语音限制无效。|音声の制限が正しくありません。
Limite de 40 rôles atteinte.|Limit of 40 roles reached.|Límite de 40 roles alcanzado.|Достигнут предел: 40 ролей.|已达到 40 个身份组的上限。|ロールの上限（40 個）に達しました。
Ce rôle ne peut pas être déplacé.|This role can’t be moved.|Este rol no se puede mover.|Эту роль нельзя переместить.|此身份组无法移动。|このロールは移動できません。
Le type du salon ne peut pas changer pendant un déplacement.|A channel can’t change type when it’s moved.|El tipo de canal no puede cambiar al moverlo.|При перемещении нельзя менять тип канала.|移动时无法更改频道类型。|移動でチャンネルの種類は変えられません。
Un salon porte déjà ce nom dans cette catégorie.|A channel in this category already has that name.|Ya hay un canal con ese nombre en esta categoría.|В этой категории уже есть канал с таким названием.|此类别中已有同名频道。|このカテゴリーには同じ名前のチャンネルがあります。
Ce salon a changé de place. Réessaie.|This channel has been moved. Try again.|Este canal ha cambiado de sitio. Vuelve a intentarlo.|Канал уже переместили. Попробуй снова.|此频道的位置已改变，请重试。|チャンネルの位置が変わりました。もう一度お試しください。
Droit de gérer les invitations requis.|You need permission to manage invites.|Necesitas permiso para gestionar las invitaciones.|Нужно право управлять приглашениями.|你需要管理邀请的权限。|招待を管理する権限が必要です。
Cette invitation n’est plus active.|This invite is no longer active.|Esta invitación ya no está activa.|Это приглашение больше не действует.|此邀请已失效。|この招待は無効になっています。
Un code est déjà actif. Ferme puis rouvre les invitations pour le retrouver.|A code is already active. Close and reopen the invites to see it.|Ya hay un código activo. Cierra y vuelve a abrir las invitaciones para verlo.|Код уже действует. Закрой и снова открой приглашения, чтобы его увидеть.|已有有效的邀请码。请关闭并重新打开邀请窗口查看。|有効なコードがすでにあります。招待画面を開き直すと表示されます。
Paramètres d’invitation invalides.|Invalid invite settings.|Ajustes de invitación no válidos.|Недопустимые параметры приглашения.|邀请设置无效。|招待の設定が正しくありません。
Ce code est invalide, expiré ou révoqué. Vérifie que tu utilises le même service Kumo.|This code is invalid, expired or revoked. Check that you’re using the same Kumo service.|Este código no es válido, ha caducado o se ha revocado. Comprueba que usas el mismo servicio de Kumo.|Код неверный, истёк или отозван. Проверь, что вы пользуетесь одним и тем же сервером Kumo.|此邀请码无效、已过期或已撤销。请确认你们使用的是同一个 Kumo 服务。|このコードは無効か、期限切れか、取り消されています。同じ Kumo サービスを使っているか確認してください。
Tu ne peux plus rejoindre ce serveur par code. Contacte son propriétaire.|You can no longer join this server with a code. Contact its owner.|Ya no puedes unirte a este servidor con un código. Contacta con su propietario.|По коду на этот сервер тебе больше не войти. Свяжись с владельцем.|你无法再通过邀请码加入此服务器，请联系其所有者。|このサーバーにはコードで参加できなくなりました。オーナーに連絡してください。
Tu fais déjà partie de ce serveur.|You’re already in this server.|Ya formas parte de este servidor.|Ты уже на этом сервере.|你已经在此服务器中。|すでにこのサーバーに参加しています。
Serveur de {name}|{name}’s server|Servidor de {name}|Сервер {name}|{name} 的服务器|{name} のサーバー
Un salon texte et un salon vocal|One text channel and one voice channel|Un canal de texto y un canal de voz|Один текстовый и один голосовой канал|一个文字频道和一个语音频道|テキストとボイスのチャンネルを 1 つずつ
Un espace pour discuter avec tes proches ou réunir une communauté.|A place to chat with the people close to you or bring a community together.|Un espacio para hablar con los tuyos o reunir a una comunidad.|Место, где можно общаться с близкими или собрать сообщество.|与亲友聊天，或建立一个社区。|身近な人と話したり、コミュニティを作ったりできる場所です。
Choisir un modèle|Choose a template|Elegir una plantilla|Выбрать шаблон|选择模板|テンプレートを選ぶ
Déjà une invitation ?|Already have an invite?|¿Ya tienes una invitación?|Уже есть приглашение?|已有邀请？|招待をお持ちですか？
Rejoindre un serveur|Join a server|Unirse a un servidor|Войти на сервер|加入服务器|サーバーに参加
Qui veux-tu réunir ?|Who is it for?|¿A quién quieres reunir?|Кого хочешь собрать?|你想和谁一起使用？|誰と使いますか？
Mes amis et moi|Me and my friends|Mis amigos y yo|Я и мои друзья|我和好友|自分とフレンド
Un salon en plus pour partager vos souvenirs|An extra channel for sharing your memories|Un canal más para compartir vuestros recuerdos|Дополнительный канал для общих воспоминаний|额外提供一个分享回忆的频道|思い出を共有するチャンネルを追加
Un club ou une communauté|A club or community|Un club o una comunidad|Клуб или сообщество|社团或社区|サークルやコミュニティ
Deux salons dédiés à l’accueil et aux annonces|Two channels for welcomes and announcements|Dos canales para la bienvenida y los anuncios|Два канала: для приветствий и объявлений|两个频道，用于欢迎和公告|歓迎用とお知らせ用のチャンネルを追加
Ce choix adapte les salons de départ. Dans tous les cas, ton serveur reste sur invitation.|This choice sets the starting channels. Either way, your server stays invite-only.|Esta elección adapta los canales iniciales. En cualquier caso, tu servidor será solo por invitación.|От этого зависят начальные каналы. В любом случае на сервер можно попасть только по приглашению.|此选择决定初始频道。无论如何，你的服务器都仅限受邀者加入。|最初に用意されるチャンネルが変わります。どちらでも、サーバーは招待制です。
Passer cette étape|Skip this step|Omitir este paso|Пропустить этот шаг|跳过此步骤|この手順をスキップ
Personnalise ton serveur|Customize your server|Personaliza tu servidor|Настрой свой сервер|自定义你的服务器|サーバーをカスタマイズ
{n} salons de départ|{n} starting channels|{n} canales iniciales|Начальных каналов: {n}|{n} 个初始频道|最初のチャンネル：{n} 個
Créer le serveur|Create server|Crear el servidor|Создать сервер|创建服务器|サーバーを作成
Serveur créé.|Server created.|Servidor creado.|Сервер создан.|服务器已创建。|サーバーを作成しました。
Choisis une image PNG, JPG ou WebP de 5 Mo maximum.|Choose a PNG, JPG or WebP image up to 5 MB.|Elige una imagen PNG, JPG o WebP de 5 MB como máximo.|Выбери изображение PNG, JPG или WebP до 5 МБ.|请选择不超过 5 MB 的 PNG、JPG 或 WebP 图片。|5 MB までの PNG、JPG、WebP 画像を選んでください。
Impossible de lire cette image.|This image can’t be read.|No se puede leer esta imagen.|Не удалось прочитать изображение.|无法读取此图片。|この画像を読み込めません。
Saisis le code que tu as reçu.|Enter the code you received.|Escribe el código que has recibido.|Введи полученный код.|请输入你收到的邀请码。|受け取ったコードを入力してください。
Tu rejoindras le serveur avec ce profil|You’ll join the server with this profile|Te unirás al servidor con este perfil|Ты войдёшь на сервер с этим профилем|你将以此个人资料加入服务器|このプロフィールでサーバーに参加します
Tu as rejoint « {name} ».|You joined “{name}”.|Te has unido a «{name}».|Теперь ты на сервере «{name}».|你已加入“{name}”。|「{name}」に参加しました。
Dans cet aperçu local, le code fonctionne entre comptes du même navigateur.|In this local preview, the code works between accounts in the same browser.|En esta vista previa local, el código funciona entre cuentas del mismo navegador.|В этой локальной версии код работает между аккаунтами в одном браузере.|在此本地预览中，邀请码可在同一浏览器的账号之间使用。|このローカルプレビューでは、同じブラウザー内のアカウント間でコードを使えます。
Le code fonctionne pour les comptes connectés au même service Kumo.|The code works for accounts signed in to the same Kumo service.|El código funciona con las cuentas conectadas al mismo servicio de Kumo.|Код работает для аккаунтов на том же сервере Kumo.|邀请码适用于登录同一 Kumo 服务的账号。|コードは、同じ Kumo サービスにログインしているアカウントで使えます。
Inviter sur « {name} »|Invite to “{name}”|Invitar a «{name}»|Пригласить на «{name}»|邀请加入“{name}”|「{name}」に招待
Expire le {date}|Expires {date}|Caduca el {date}|Истекает {date}|{date} 到期|有効期限：{date}
{n} utilisation|{n} use|{n} uso|Использовано: {n}|已使用 {n} 次|使用回数：{n}
{n} utilisations|{n} uses|{n} usos|Использовано: {n}|已使用 {n} 次|使用回数：{n}
Ce code cessera de fonctionner immédiatement. Les membres actuels garderont leur accès.|This code will stop working right away. Current members will keep their access.|Este código dejará de funcionar de inmediato. Los miembros actuales conservarán el acceso.|Код сразу перестанет работать. Нынешние участники сохранят доступ.|此邀请码将立即失效，现有成员仍可继续访问。|このコードはすぐに使えなくなります。今のメンバーはそのまま利用できます。
Révoquer le code|Revoke code|Revocar el código|Отозвать код|撤销邀请码|コードを取り消す
Validité|Valid for|Validez|Срок действия|有效期|有効期間
1 heure|1 hour|1 hora|1 час|1 小时|1 時間
24 heures|24 hours|24 horas|24 часа|24 小时|24 時間
Illimitées|Unlimited|Ilimitados|Без ограничений|不限次数|無制限
Une seule|Just one|Solo uno|Одно|仅一次|1 回だけ
Générer le code|Generate code|Generar el código|Создать код|生成邀请码|コードを作成
Aucun autre ami à ajouter pour le moment.|No other friends to add right now.|No hay más amigos que añadir por ahora.|Сейчас больше некого добавить.|暂无其他可添加的好友。|今のところ、ほかに追加できるフレンドはいません。
Les nouveaux membres pourront lire l’historique des salons auxquels ils ont accès.|New members will be able to read the history of the channels they can access.|Los nuevos miembros podrán leer el historial de los canales a los que tengan acceso.|Новые участники увидят историю доступных им каналов.|新成员可以查看其有权访问的频道的历史记录。|新しいメンバーは、アクセスできるチャンネルの履歴を読めます。
Le code est sélectionné. Copie-le depuis ce champ.|The code is selected. Copy it from this field.|El código está seleccionado. Cópialo desde este campo.|Код выделен. Скопируй его из этого поля.|邀请码已选中，请从此输入框复制。|コードを選択しました。この欄からコピーしてください。
Gérer les émojis et stickers|Manage emoji and stickers|Gestionar emojis y stickers|Управлять эмодзи и стикерами|管理表情和贴纸|絵文字とステッカーを管理
Rôle du serveur · {name}|Server role · {name}|Rol del servidor · {name}|Роль на сервере · {name}|服务器身份组 · {name}|サーバーのロール · {name}
Ce salon est en lecture seule.|This channel is read-only.|Este canal es de solo lectura.|Этот канал доступен только для чтения.|此频道为只读。|このチャンネルは閲覧のみです。
Modifier la catégorie|Edit category|Editar la categoría|Изменить категорию|编辑类别|カテゴリーを編集
Glisse pour déplacer · Clic droit pour modifier · Alt + ↑ ou ↓|Drag to move · Right-click to edit · Alt + ↑ or ↓|Arrastra para mover · Clic derecho para editar · Alt + ↑ o ↓|Перетащи, чтобы переместить · Правый клик, чтобы изменить · Alt + ↑ или ↓|拖动可移动 · 右键可编辑 · Alt + ↑ 或 ↓|ドラッグで移動 · 右クリックで編集 · Alt + ↑ または ↓
`);
// Messages du serveur contenant une valeur, reconnus au moment de l'affichage.
KumoI18n.addMessages([
  '{libelle} · option désactivée par l’administration.',
  'Envoi suspendu temporairement. Réessaie dans {n} min.',
  'Mode lent de cet espace · réessaie dans {n} s.',
  'Mode lent · réessaie dans {n} s.',
  'Limite de {n} sons atteinte.',
  'Durée en secondes · {liste}',
]);
