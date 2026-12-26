'use strict';
// Textes de l'interface principale : amis, discussions, paramètres, activité et navigation.
KumoI18n.add(`
Partage son écran|Sharing their screen|Está compartiendo la pantalla|Показывает экран|正在共享屏幕|画面を共有中
Joue à|Playing|Jugando a|Играет в|正在玩|プレイ中
Joue à {jeu}|Playing {jeu}|Jugando a {jeu}|Играет в {jeu}|正在玩 {jeu}|{jeu} をプレイ中
Écoute {titre}|Listening to {titre}|Escuchando {titre}|Слушает {titre}|正在听 {titre}|{titre} を再生中
Pochette|Cover art|Portada|Обложка|封面|ジャケット
Écoute en ce moment|Listening now|Escuchando ahora|Сейчас слушает|正在收听|再生中
Retirer {name}|Remove {name}|Quitar {name}|Убрать {name}|移除 {name}|{name} を削除
Ex. jeu.exe|E.g. game.exe|Ej. juego.exe|Напр. game.exe|例如 game.exe|例：game.exe
Indique le nom du processus tel qu’il apparaît sur cet ordinateur, sans chemin. Kumo le compare uniquement quand le partage des jeux est actif. Tes amis verront le titre choisi.|Enter the process name as it appears on this computer, without a path. Kumo only checks it while game sharing is on. Your friends will see the title you choose.|Escribe el nombre del proceso tal como aparece en este equipo, sin la ruta. Kumo solo lo compara cuando compartes tus juegos. Tus amigos verán el título que elijas.|Укажи имя процесса так, как оно видно на этом компьютере, без пути. Kumo сверяет его, только когда включён показ игр. Друзья увидят выбранное тобой название.|请填写此电脑上显示的进程名，不含路径。只有开启游戏分享时 Kumo 才会比对。好友会看到你设置的名称。|このパソコンに表示されるプロセス名を、パスなしで入力してください。照合するのはゲームの共有がオンのときだけです。フレンドには設定したタイトルが表示されます。
Processus|Process|Proceso|Процесс|进程|プロセス
Titre affiché|Displayed title|Título visible|Отображаемое название|显示名称|表示するタイトル
Indique le processus sans dossier et un titre.|Enter the process without a folder, and a title.|Indica el proceso sin carpeta y un título.|Укажи процесс без папки и название.|请填写不含文件夹的进程名和一个名称。|フォルダーを除いたプロセス名と、タイトルを入力してください。
Retire un jeu avant d’en ajouter un autre.|Remove a game before adding another.|Quita un juego antes de añadir otro.|Убери одну игру, чтобы добавить другую.|请先移除一个游戏再添加。|追加する前にゲームを 1 つ削除してください。
Activité · Kumo|Activity · Kumo|Actividad · Kumo|Активность · Kumo|活动 · Kumo|アクティビティ · Kumo
Afficher les conversations|Show conversations|Mostrar las conversaciones|Показать беседы|显示会话|会話を表示
Impossible de modifier la visibilité.|Couldn’t change the visibility.|No se pudo cambiar la visibilidad.|Не удалось изменить видимость.|无法更改可见性。|表示設定を変更できませんでした。
Kumo · Connexion|Kumo · Sign in|Kumo · Iniciar sesión|Kumo · Вход|Kumo · 登录|Kumo · ログイン
Kumo · Amis et messages privés|Kumo · Friends and direct messages|Kumo · Amigos y mensajes privados|Kumo · Друзья и личные сообщения|Kumo · 好友与私信|Kumo · フレンドとダイレクトメッセージ
Menu de {nom}|{nom} menu|Menú de {nom}|Меню: {nom}|{nom} 的菜单|{nom} のメニュー
{salon} · {n} en direct|{salon} · {n} live|{salon} · {n} en directo|{salon} · в эфире: {n}|{salon} · {n} 人在线|{salon} · {n} 人が通話中
Connexion au micro…|Connecting to your mic…|Conectando el micrófono…|Подключение микрофона…|正在连接麦克风…|マイクに接続中…
Amis · Kumo|Friends · Kumo|Amigos · Kumo|Друзья · Kumo|好友 · Kumo|フレンド · Kumo
Afficher les salons|Show channels|Mostrar los canales|Показать каналы|显示频道|チャンネルを表示
Console du serveur|Server console|Consola del servidor|Консоль сервера|服务器控制台|サーバーコンソール
Réactiver les notifications|Turn notifications back on|Reactivar las notificaciones|Включить уведомления|重新开启通知|通知をオンに戻す
Désactiver les notifications|Turn off notifications|Desactivar las notificaciones|Отключить уведомления|关闭通知|通知をオフにする
Membres du groupe|Group members|Miembros del grupo|Участники группы|群组成员|グループのメンバー
Membres du serveur|Server members|Miembros del servidor|Участники сервера|服务器成员|サーバーのメンバー
Rechercher (Ctrl + K)|Search (Ctrl + K)|Buscar (Ctrl + K)|Поиск (Ctrl + K)|搜索 (Ctrl + K)|検索（Ctrl + K）
Écrire dans {nom}|Message {nom}|Escribir en {nom}|Написать в {nom}|发送消息到 {nom}|{nom} に送信
Envoyer un message dans #{nom}|Message #{nom}|Enviar un mensaje en #{nom}|Написать в #{nom}|发送消息到 #{nom}|#{nom} に送信
Envoyer un message à @{nom}|Message @{nom}|Enviar un mensaje a @{nom}|Написать @{nom}|发送消息给 @{nom}|@{nom} に送信
Ajouter un membre|Add a member|Añadir un miembro|Добавить участника|添加成员|メンバーを追加
Non chiffré|Not encrypted|Sin cifrar|Не зашифровано|未加密|暗号化なし
Profil de {nom}|{nom}’s profile|Perfil de {nom}|Профиль {nom}|{nom} 的资料|{nom} のプロフィール
Afficher les messages précédents|Show earlier messages|Mostrar mensajes anteriores|Показать предыдущие сообщения|显示更早的消息|以前のメッセージを表示
Conversation privée|Private conversation|Conversación privada|Личная беседа|私密会话|プライベートな会話
Bienvenue dans {nom} !|Welcome to {nom}!|¡Te damos la bienvenida a {nom}!|Добро пожаловать в {nom}!|欢迎来到 {nom}！|{nom} へようこそ！
Bienvenue, {nom} !|Welcome, {nom}!|¡Hola, {nom}!|Добро пожаловать, {nom}!|欢迎你，{nom}！|ようこそ、{nom} さん！
Seuls les membres du groupe peuvent lire et écrire ici.|Only group members can read and write here.|Solo los miembros del grupo pueden leer y escribir aquí.|Читать и писать здесь могут только участники группы.|只有群组成员可以在此查看和发送消息。|ここで読み書きできるのはグループのメンバーだけです。
Envoie le premier message de ce salon.|Send the first message in this channel.|Envía el primer mensaje de este canal.|Отправь первое сообщение в этом канале.|在此频道发送第一条消息吧。|このチャンネルで最初のメッセージを送りましょう。
Envoie un message pour lancer la conversation.|Send a message to start the conversation.|Envía un mensaje para empezar la conversación.|Напиши сообщение, чтобы начать беседу.|发送一条消息，开始聊天。|メッセージを送って会話を始めましょう。
Aucun salon textuel accessible.|No text channel available to you.|No tienes acceso a ningún canal de texto.|Нет доступных текстовых каналов.|没有可访问的文字频道。|利用できるテキストチャンネルがありません。
Message non envoyé.|Message not sent.|Mensaje no enviado.|Сообщение не отправлено.|消息未发送。|メッセージを送信できませんでした。
En attente du message précédent.|Waiting for the previous message.|Esperando al mensaje anterior.|Ожидает предыдущего сообщения.|正在等待上一条消息。|前のメッセージの送信を待っています。
Un message n’a pas pu être envoyé. Rouvre la discussion pour réessayer.|A message couldn’t be sent. Reopen the chat to try again.|No se pudo enviar un mensaje. Vuelve a abrir el chat para reintentarlo.|Не удалось отправить сообщение. Открой чат снова и повтори.|有一条消息发送失败。请重新打开会话再试。|送信できなかったメッセージがあります。会話を開き直してもう一度お試しください。
Choisis une image PNG, JPG, GIF ou WebP de 3 Mo maximum.|Choose a PNG, JPG, GIF or WebP image up to 3 MB.|Elige una imagen PNG, JPG, GIF o WebP de 3 MB como máximo.|Выбери изображение PNG, JPG, GIF или WebP до 3 МБ.|请选择不超过 3 MB 的 PNG、JPG、GIF 或 WebP 图片。|3 MB 以下の PNG、JPG、GIF、WebP 画像を選んでください。
Lecture du fichier impossible.|Couldn’t read the file.|No se pudo leer el archivo.|Не удалось прочитать файл.|无法读取文件。|ファイルを読み込めませんでした。
Aucun message trouvé.|No messages found.|No se encontró ningún mensaje.|Сообщения не найдены.|未找到消息。|メッセージが見つかりません。
Ex. bons-plans|E.g. good-deals|Ej. ofertas|Напр. находки|例如 好物分享|例：お得情報
Description (facultative)|Description (optional)|Descripción (opcional)|Описание (необязательно)|说明（可选）|説明（任意）
De quoi parle-t-on ici ?|What’s this channel about?|¿De qué se habla aquí?|О чём этот канал?|这里聊什么？|ここでは何を話しますか？
Créer le salon|Create channel|Crear el canal|Создать канал|创建频道|チャンネルを作成
Ouvrir|Open|Abrir|Открыть|打开|開く
Les serveurs que tu as créés ou rejoints.|Servers you created or joined.|Los servidores que has creado o a los que te has unido.|Серверы, которые ты создал или в которые вступил.|你创建或加入的服务器。|作成または参加したサーバーです。
Message introuvable.|Message not found.|Mensaje no encontrado.|Сообщение не найдено.|找不到该消息。|メッセージが見つかりません。
Le vocal nécessite l’application ou une connexion HTTPS.|Voice chat needs the app or an HTTPS connection.|El chat de voz requiere la aplicación o una conexión HTTPS.|Для голосового чата нужно приложение или соединение HTTPS.|语音聊天需要使用应用或 HTTPS 连接。|ボイスチャットにはアプリまたは HTTPS 接続が必要です。
Rejoindre « {nom} »|Join “{nom}”|Unirse a «{nom}»|Войти в «{nom}»|加入“{nom}”|「{nom}」に参加
Autorise le micro pour discuter avec les membres de ce salon.|Allow your mic to talk with people in this channel.|Permite el micrófono para hablar con los miembros de este canal.|Разреши доступ к микрофону, чтобы говорить с участниками канала.|请允许使用麦克风，与此频道的成员交谈。|マイクを許可して、このチャンネルのメンバーと話しましょう。
Indique un nom.|Enter a name.|Indica un nombre.|Укажи название.|请输入名称。|名前を入力してください。
Demande envoyée.|Request sent.|Solicitud enviada.|Заявка отправлена.|请求已发送。|申請を送りました。
Salon vocal créé.|Voice channel created.|Canal de voz creado.|Голосовой канал создан.|语音频道已创建。|ボイスチャンネルを作成しました。
Tout marquer comme lu|Mark all as read|Marcar todo como leído|Отметить всё как прочитанное|全部标为已读|すべて既読にする
Retirer cet ami ?|Remove this friend?|¿Eliminar a este amigo?|Удалить из друзей?|删除这位好友？|フレンドから削除しますか？
La conversation avec {nom} restera masquée jusqu’à ce que vous soyez à nouveau amis.|Your conversation with {nom} will stay hidden until you’re friends again.|La conversación con {nom} quedará oculta hasta que volváis a ser amigos.|Беседа с {nom} будет скрыта, пока вы снова не станете друзьями.|在你们重新成为好友之前，与 {nom} 的会话将保持隐藏。|もう一度フレンドになるまで、{nom} との会話は表示されません。
{nom} a rejoint le serveur.|{nom} joined the server.|{nom} se ha unido al servidor.|{nom} теперь на сервере.|{nom} 加入了服务器。|{nom} がサーバーに参加しました。
Demande acceptée.|Request accepted.|Solicitud aceptada.|Заявка принята.|已接受请求。|申請を承認しました。
Demande refusée.|Request declined.|Solicitud rechazada.|Заявка отклонена.|已拒绝请求。|申請を拒否しました。
Demande annulée.|Request cancelled.|Solicitud cancelada.|Заявка отменена.|已取消请求。|申請を取り消しました。
Ami retiré.|Friend removed.|Amigo eliminado.|Удалено из друзей.|已删除好友。|フレンドから削除しました。
Notifications désactivées pour cette discussion.|Notifications are off for this chat.|Notificaciones desactivadas para este chat.|Уведомления этого чата отключены.|已关闭此会话的通知。|この会話の通知をオフにしました。
Notifications réactivées.|Notifications are back on.|Notificaciones reactivadas.|Уведомления снова включены.|已重新开启通知。|通知をオンに戻しました。
Aucun message épinglé.|No pinned messages.|No hay mensajes fijados.|Нет закреплённых сообщений.|没有置顶消息。|ピン留めしたメッセージはありません。
Rechercher dans {nom}|Search in {nom}|Buscar en {nom}|Поиск в {nom}|在 {nom} 中搜索|{nom} 内を検索
Rechercher dans la conversation|Search this conversation|Buscar en la conversación|Поиск в беседе|在会话中搜索|会話内を検索
Rechercher un message|Search messages|Buscar un mensaje|Найти сообщение|搜索消息|メッセージを検索
Message désépinglé.|Message unpinned.|Mensaje desfijado.|Сообщение откреплено.|已取消置顶。|ピン留めを外しました。
Message épinglé.|Message pinned.|Mensaje fijado.|Сообщение закреплено.|消息已置顶。|メッセージをピン留めしました。
Texte copié.|Text copied.|Texto copiado.|Текст скопирован.|文本已复制。|テキストをコピーしました。
Cette action est définitive.|This can’t be undone.|Esta acción no se puede deshacer.|Это действие нельзя отменить.|此操作无法撤销。|この操作は取り消せません。
Nouvelle demande d’ami.|New friend request.|Nueva solicitud de amistad.|Новая заявка в друзья.|新的好友请求。|新しいフレンド申請があります。
{nom} en privé|{nom} in a direct message|{nom} en privado|{nom} в личных сообщениях|{nom} 的私信|{nom} からのダイレクトメッセージ
{nom} dans {salon}|{nom} in {salon}|{nom} en {salon}|{nom} в {salon}|{nom} 在 {salon}|{nom}（{salon}）
Synchronisation interrompue.|Sync interrupted.|Sincronización interrumpida.|Синхронизация прервана.|同步已中断。|同期が中断されました。
Connexion interrompue. Nouvelle tentative en cours…|Connection lost. Trying again…|Conexión interrumpida. Reintentando…|Соединение прервано. Повторное подключение…|连接已断开，正在重试…|接続が切れました。再接続しています…
Connexion rétablie.|Back online.|Conexión restablecida.|Соединение восстановлено.|连接已恢复。|接続が回復しました。
Connexion au serveur impossible|Can’t reach the server|No se puede conectar con el servidor|Не удаётся подключиться к серверу|无法连接服务器|サーバーに接続できません
Local|Local|Local|Локально|本地|ローカル
Version {version}|Version {version}|Versión {version}|Версия {version}|版本 {version}|バージョン {version}
Canal de mises à jour signées · {etat}|Signed update channel · {etat}|Canal de actualizaciones firmadas · {etat}|Канал подписанных обновлений · {etat}|签名更新通道 · {etat}|署名付き更新チャンネル · {etat}
@pseudo|@username|@usuario|@имя|@用户名|@ユーザー名
@pseudo 10|@username 10|@usuario 10|@имя 10|@用户名 10|@ユーザー名 10
@pseudo images|@username images|@usuario images|@имя images|@用户名 images|@ユーザー名 images
@pseudo fr|@username fr|@usuario fr|@имя fr|@用户名 fr|@ユーザー名 fr
Chercher un ami ou un groupe|Find a friend or group|Buscar un amigo o un grupo|Найти друга или группу|查找好友或群组|フレンドやグループを検索
Conversations non lues|Unread conversations|Conversaciones no leídas|Непрочитанные беседы|未读会话|未読の会話
Voir toutes les conversations|See all conversations|Ver todas las conversaciones|Показать все беседы|查看全部会话|すべての会話を表示
Aucune conversation trouvée.|No conversations found.|No se encontró ninguna conversación.|Беседы не найдены.|未找到会话。|会話が見つかりません。
Tout afficher|Show all|Mostrar todo|Показать всё|显示全部|すべて表示
{n} membre|{n} member|{n} miembro|Участников: {n}|{n} 名成员|メンバー {n} 人
{n} membres|{n} members|{n} miembros|Участников: {n}|{n} 名成员|メンバー {n} 人
Autres actions|More actions|Más acciones|Другие действия|更多操作|その他の操作
Chercher dans la liste|Search the list|Buscar en la lista|Поиск по списку|在列表中查找|リスト内を検索
Filtres des amis|Friend filters|Filtros de amigos|Фильтры друзей|好友筛选|フレンドの絞り込み
Type de demande|Request type|Tipo de solicitud|Тип заявки|请求类型|申請の種類
Filtrer les favoris|Filter favorites|Filtrar los favoritos|Только избранные|筛选收藏|お気に入りで絞り込む
Demande envoyée|Request sent|Solicitud enviada|Заявка отправлена|已发送请求|申請を送信済み
Demande reçue|Request received|Solicitud recibida|Заявка получена|收到请求|申請を受信
Compte bloqué|Blocked account|Cuenta bloqueada|Аккаунт заблокирован|已屏蔽的账号|ブロック中のアカウント
Voir le profil de {nom}|View {nom}’s profile|Ver el perfil de {nom}|Открыть профиль {nom}|查看 {nom} 的资料|{nom} のプロフィールを表示
Voir mon profil|View my profile|Ver mi perfil|Открыть мой профиль|查看我的资料|自分のプロフィールを表示
Essaie un autre pseudo.|Try another username.|Prueba con otro nombre.|Попробуй другое имя.|换个用户名试试。|別のユーザー名でお試しください。
Aucun favori ici|No favorites here|No hay favoritos aquí|Здесь нет избранных|这里没有收藏|お気に入りはありません
Utilise l’étoile à côté d’un ami pour le retrouver plus vite.|Use the star next to a friend to find them faster.|Usa la estrella junto a un amigo para encontrarlo antes.|Нажми на звезду рядом с другом, чтобы быстрее его находить.|点击好友旁的星标，就能更快找到。|フレンドの横にある星を押すと、すぐに見つけられます。
Tu peux aussi écrire à un ami hors ligne.|You can also message friends who are offline.|También puedes escribir a un amigo sin conexión.|Другу не в сети тоже можно написать.|好友离线时也可以发消息。|オフラインのフレンドにもメッセージを送れます。
Les invitations de tes amis apparaîtront ici.|Requests from your friends will appear here.|Las solicitudes de tus amigos aparecerán aquí.|Здесь появятся заявки от друзей.|好友发来的请求会显示在这里。|フレンドからの申請はここに表示されます。
Tes demandes en attente apparaîtront ici.|Your pending requests will appear here.|Tus solicitudes pendientes aparecerán aquí.|Здесь появятся твои заявки, ожидающие ответа.|你待处理的请求会显示在这里。|返事待ちの申請はここに表示されます。
Les comptes que tu bloques apparaîtront ici.|Accounts you block will appear here.|Las cuentas que bloquees aparecerán aquí.|Здесь появятся заблокированные тобой аккаунты.|你屏蔽的账号会显示在这里。|ブロックしたアカウントはここに表示されます。
Aucun ami|No friends yet|Aún no hay amigos|Пока нет друзей|还没有好友|フレンドはまだいません
Ajoute un ami avec son pseudo.|Add a friend by username.|Añade a un amigo con su nombre de usuario.|Добавь друга по имени пользователя.|通过用户名添加好友。|ユーザー名でフレンドを追加しましょう。
Bloquer {nom} ?|Block {nom}?|¿Bloquear a {nom}?|Заблокировать {nom}?|屏蔽 {nom}？|{nom} をブロックしますか？
Cette action retire {nom} de tes amis et masque votre conversation privée.|This removes {nom} from your friends and hides your private conversation.|Esto elimina a {nom} de tus amigos y oculta vuestra conversación privada.|{nom} исчезнет из списка друзей, а ваша личная беседа будет скрыта.|这会将 {nom} 从好友中删除，并隐藏你们的私信。|{nom} をフレンドから削除し、二人の会話を非表示にします。
Ce compte ne pourra plus t’envoyer de demande d’ami.|This account won’t be able to send you friend requests.|Esta cuenta ya no podrá enviarte solicitudes de amistad.|Этот аккаунт больше не сможет отправлять тебе заявки в друзья.|此账号将无法再向你发送好友请求。|このアカウントからフレンド申請が届かなくなります。
Tu pourras le débloquer dans l’onglet Bloqués.|You can undo this from the Blocked tab.|Podrás desbloquear la cuenta en la pestaña Bloqueados.|Снять блокировку можно на вкладке «Заблокированные».|你可以在“已屏蔽”标签页中取消屏蔽。|「ブロック中」タブからいつでも解除できます。
Compte bloqué.|Account blocked.|Cuenta bloqueada.|Аккаунт заблокирован.|账号已屏蔽。|アカウントをブロックしました。
Compte débloqué.|Account unblocked.|Cuenta desbloqueada.|Аккаунт разблокирован.|已取消屏蔽账号。|ブロックを解除しました。
Indique le pseudo de ton ami.|Enter your friend’s username.|Escribe el nombre de usuario de tu amigo.|Укажи имя друга.|请输入好友的用户名。|フレンドのユーザー名を入力してください。
Gauche|Left|Izquierda|Слева|左侧|左
Droite|Right|Derecha|Справа|右侧|右
Haut|Top|Arriba|Сверху|顶部|上
Bas|Bottom|Abajo|Снизу|底部|下
Enregistré sur cet appareil|Saved on this device|Guardado en este dispositivo|Сохранено на этом устройстве|已保存在此设备|この端末に保存しました
Stockage plein ou bloqué · réglage temporaire|Storage full or blocked · temporary setting|Almacenamiento lleno o bloqueado · ajuste temporal|Хранилище заполнено или недоступно · настройка временная|存储已满或被禁用 · 设置仅临时有效|保存領域が不足または利用不可 · 一時的な設定です
Position de la barre|Bar position|Posición de la barra|Положение панели|导航栏位置|バーの位置
Noms des serveurs|Server names|Nombres de los servidores|Названия серверов|服务器名称|サーバー名の表示
Sur la barre horizontale, si la place le permet.|On the horizontal bar, when there’s room.|En la barra horizontal, si hay espacio.|На горизонтальной панели, если хватает места.|在横向导航栏上，空间足够时显示。|横向のバーに、余裕があるとき表示します。
Photo personnelle|Your own photo|Foto propia|Своё фото|自己的照片|自分の写真
Sur cet appareil uniquement · 8 Mo maximum|On this device only · up to 8 MB|Solo en este dispositivo · 8 MB como máximo|Только на этом устройстве · до 8 МБ|仅限此设备 · 最大 8 MB|この端末のみ · 最大 8 MB
Retirer le fond|Remove background|Quitar el fondo|Убрать фон|移除背景|背景を削除
Choisis un JPEG, PNG ou WebP de 8 Mo maximum.|Choose a JPEG, PNG or WebP up to 8 MB.|Elige un JPEG, PNG o WebP de 8 MB como máximo.|Выбери JPEG, PNG или WebP до 8 МБ.|请选择不超过 8 MB 的 JPEG、PNG 或 WebP。|8 MB 以下の JPEG、PNG、WebP を選んでください。
Envoyer (Ctrl + Entrée)|Send (Ctrl + Enter)|Enviar (Ctrl + Intro)|Отправить (Ctrl + Enter)|发送 (Ctrl + Enter)|送信（Ctrl + Enter）
Soutien à Kumo|Kumo supporter|Apoya a Kumo|Поддерживает Kumo|Kumo 支持者|Kumo のサポーター
Progression|Progress|Progreso|Прогресс|进度|進み具合
{email} · vérifiée|{email} · verified|{email} · verificado|{email} · подтверждён|{email} · 已验证|{email} · 確認済み
{email} · non vérifiée|{email} · not verified|{email} · sin verificar|{email} · не подтверждён|{email} · 未验证|{email} · 未確認
Inviter une personne sur le même réseau|Invite someone on the same network|Invitar a alguien de la misma red|Пригласить человека из той же сети|邀请同一网络中的人|同じネットワークの人を招待
Tes amis actuels peuvent toujours t’écrire.|Your current friends can still message you.|Tus amigos actuales podrán seguir escribiéndote.|Нынешние друзья по-прежнему смогут тебе писать.|现有好友仍可给你发消息。|今のフレンドは引き続きメッセージを送れます。
{n} compte(s) · Gérer la liste|{n} account(s) · Manage list|{n} cuenta(s) · Gestionar la lista|Аккаунтов: {n} · Управлять списком|{n} 个账号 · 管理列表|{n} 件 · リストを管理
Désactive pour apparaître hors ligne.|Turn off to appear offline.|Desactívalo para aparecer sin conexión.|Выключи, чтобы казаться не в сети.|关闭后将显示为离线。|オフにするとオフラインと表示されます。
Le partage est actuellement bloqué par l’administration.|Sharing is currently blocked by the administrators.|La administración ha bloqueado esta función por ahora.|Сейчас показ активности заблокирован администрацией.|管理员目前已禁止分享。|現在、共有は管理者により停止されています。
Afficher mon statut et autoriser le partage en direct avec mes amis depuis Activité.|Show my status and allow live sharing with my friends from Activity.|Mostrar mi estado y permitir compartir en directo con mis amigos desde Actividad.|Показывать мой статус и разрешить друзьям видеть мою активность из раздела «Активность».|显示我的状态，并允许在“活动”中与好友实时分享。|ステータスを表示し、「アクティビティ」からフレンドにリアルタイムで共有できるようにします。
Envoyer un indicateur de saisie pendant la rédaction.|Let others know while you’re writing.|Avisar a los demás mientras escribes.|Показывать другим, что ты набираешь сообщение.|编写消息时让对方知道。|メッセージの作成中であることを相手に知らせます。
Rapprocher les messages et réduire les avatars.|Bring messages closer and shrink avatars.|Acercar los mensajes y reducir los avatares.|Сблизить сообщения и уменьшить аватары.|让消息更紧凑，并缩小头像。|メッセージの間隔を詰め、アイコンを小さくします。
Exemple · 16:30|Example · 16:30|Ejemplo · 16:30|Пример · 16:30|示例 · 16:30|例 · 16:30
Désactive pour utiliser Ctrl + Entrée. Maj + Entrée ajoute une ligne.|Turn off to use Ctrl + Enter. Shift + Enter adds a line.|Desactívalo para usar Ctrl + Intro. Mayús + Intro añade una línea.|Выключи, чтобы отправлять по Ctrl + Enter. Shift + Enter добавляет строку.|关闭后使用 Ctrl + Enter 发送。Shift + Enter 换行。|オフにすると Ctrl + Enter で送信します。Shift + Enter で改行します。
Sinon, un clic ouvre la pièce jointe.|Otherwise, a click opens the attachment.|Si no, un clic abre el archivo adjunto.|Если выключено, вложение открывается по щелчку.|关闭后，点击即可打开附件。|オフのときはクリックで添付ファイルを開きます。
Masquer les compteurs sous les messages.|Turn off to hide the counters below messages.|Desactívalo para ocultar los contadores bajo los mensajes.|Выключи, чтобы скрыть счётчики под сообщениями.|关闭后将隐藏消息下方的计数。|オフにするとメッセージ下のカウンターを隠します。
Bannière dans Kumo pour les autres discussions.|Banner in Kumo for your other chats.|Aviso dentro de Kumo para los demás chats.|Уведомление внутри Kumo о других чатах.|在 Kumo 内以横幅提示其他会话。|ほかの会話の新着を Kumo 内のバナーで知らせます。
Le contenu des messages privés chiffrés reste masqué.|Encrypted direct messages stay hidden.|El contenido de los mensajes privados cifrados sigue oculto.|Текст зашифрованных личных сообщений остаётся скрытым.|加密私信的内容始终隐藏。|暗号化されたダイレクトメッセージの内容は表示されません。
Afficher les nouvelles demandes.|Show new requests.|Mostrar las solicitudes nuevas.|Показывать новые заявки.|显示新的请求。|新しい申請を表示します。
Jouer une tonalité à chaque notification de message.|Play a tone with every message notification.|Reproducir un tono con cada notificación de mensaje.|Воспроизводить сигнал при каждом уведомлении о сообщении.|每次收到消息通知时播放提示音。|メッセージの通知ごとに音を鳴らします。
Le statut Ne pas déranger et les conversations mises en sourdine coupent les alertes de message.|The Do not disturb status and muted conversations silence message alerts.|El estado No molestar y las conversaciones silenciadas desactivan los avisos de mensajes.|Статус «Не беспокоить» и отключённые уведомления беседы заглушают оповещения о сообщениях.|处于“请勿打扰”状态或会话已静音时，不会发出消息提醒。|「取り込み中」のときや通知をオフにした会話では、メッセージの通知は届きません。
Agrandir les textes de l’interface et du chat.|Enlarge text in the interface and chat.|Ampliar los textos de la interfaz y del chat.|Увеличить текст интерфейса и чата.|放大界面和聊天文字。|画面とチャットの文字を大きくします。
Accentuer les textes secondaires et retirer les fonds du chat.|Strengthen secondary text and remove chat backgrounds.|Resaltar los textos secundarios y quitar los fondos del chat.|Выделить второстепенный текст и убрать фон чата.|加强次要文字，并移除聊天背景。|補助テキストを見やすくし、チャットの背景を消します。
Désactiver les transitions et le défilement animé.|Turn off transitions and animated scrolling.|Desactivar las transiciones y el desplazamiento animado.|Отключить переходы и плавную прокрутку.|关闭过渡效果和滚动动画。|画面の切り替え効果とスクロールの動きをなくします。
Échap|Esc|Esc|Esc|Esc|Esc
Maj + Entrée|Shift + Enter|Mayús + Intro|Shift + Enter|Shift + Enter|Shift + Enter
Ctrl + Entrée|Ctrl + Enter|Ctrl + Intro|Ctrl + Enter|Ctrl + Enter|Ctrl + Enter
Par exemple, elle / she|For example, she / her|Por ejemplo, ella / she|Например, она / she|例如 她 / she|例：彼女 / she
Ce que tu fais en ce moment|What you’re up to right now|Lo que estás haciendo ahora|Чем ты сейчас занимаешься|你正在做什么|今していること
Couleur {n}|Color {n}|Color {n}|Цвет {n}|颜色 {n}|カラー {n}
Retirer la photo|Remove picture|Quitar la foto|Убрать фото|移除头像|写真を削除
Retirer la bannière|Remove banner|Quitar el banner|Убрать баннер|移除横幅|バナーを削除
Identifiant fixe · {code}|Permanent ID · {code}|ID fijo · {code}|Постоянный ID · {code}|固定 ID · {code}|固定 ID · {code}
Modifications en attente|Unsaved changes|Cambios sin guardar|Есть несохранённые изменения|有未保存的更改|未保存の変更があります
Profil enregistré|Profile saved|Perfil guardado|Профиль сохранён|资料已保存|プロフィールを保存しました
Choisis une image de 12 Mo maximum.|Choose an image up to 12 MB.|Elige una imagen de 12 MB como máximo.|Выбери изображение до 12 МБ.|请选择不超过 12 MB 的图片。|12 MB 以下の画像を選んでください。
Image illisible.|Unreadable image.|No se puede leer la imagen.|Не удалось открыть изображение.|无法读取图片。|画像を読み込めません。
Image trop détaillée. Essaie une image plus petite.|This image is too detailed. Try a smaller one.|La imagen tiene demasiado detalle. Prueba con una más pequeña.|Изображение слишком детализированное. Попробуй поменьше.|图片细节过多。请换一张更小的图片。|画像が細かすぎます。小さめの画像をお試しください。
Enregistré|Saved|Guardado|Сохранено|已保存|保存しました
Changer de mot de passe|Change password|Cambiar la contraseña|Смена пароля|更改密码|パスワードを変更
Quitter la modification ?|Discard your changes?|¿Salir de la edición?|Выйти без сохранения?|放弃编辑？|編集をやめますか？
Tes changements de profil ne seront pas enregistrés.|Your profile changes won’t be saved.|Los cambios de tu perfil no se guardarán.|Изменения профиля не сохранятся.|你对资料的更改不会保存。|プロフィールの変更は保存されません。
Abandonner|Discard|Descartar|Не сохранять|放弃更改|変更を破棄
Nuit|Night|Noche|Ночь|夜晚|夜
Perso|Custom|Propio|Своя|自定义|カスタム
Messages mis en forme, fils, fichiers, niveaux, succès, nouveaux profils et thèmes, serveur plus rapide et messages privés chiffrés automatiquement.|Formatted messages, threads, files, levels, achievements, new profiles and themes, a faster server and direct messages encrypted automatically.|Mensajes con formato, hilos, archivos, niveles, logros, nuevos perfiles y temas, un servidor más rápido y mensajes privados cifrados automáticamente.|Форматирование сообщений, ветки, файлы, уровни, достижения, новые профили и темы, более быстрый сервер и автоматическое шифрование личных сообщений.|消息格式、子话题、文件、等级、成就、全新资料页和主题、更快的服务器，以及自动加密的私信。|メッセージの書式、スレッド、ファイル、レベル、実績、新しいプロフィールとテーマ、より速いサーバー、ダイレクトメッセージの自動暗号化。
`);
