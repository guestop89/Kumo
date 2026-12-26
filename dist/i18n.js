'use strict';
// Chaînes de l’interface uniquement. Les textes saisis par les membres ne sont pas des clés.
const KumoI18n = (() => {
  const locales = ['fr', 'en', 'es', 'ru', 'zh', 'ja'];
  const rows = `
Accès privé|Private access|Acceso privado|Закрытый доступ|私人访问|限定アクセス
Maintenance|Maintenance|Mantenimiento|Технические работы|维护中|メンテナンス中
On travaille dessus, appli non disponible pour le moment :)|We're working on it. The app is temporarily unavailable :)|Estamos trabajando en ello. La aplicación no está disponible por ahora :)|Мы работаем над приложением. Сейчас оно недоступно :)|我们正在维护，应用暂时无法使用 :)|作業中のため、現在アプリはご利用いただけません :)
Langue|Language|Idioma|Язык|语言|言語
Langue de l’interface|Interface language|Idioma de la interfaz|Язык интерфейса|界面语言|表示言語
Pronoms|Pronouns|Pronombres|Местоимения|人称代词|代名詞
Facultatif|Optional|Opcional|Необязательно|可选|任意
Continuer|Continue|Continuar|Продолжить|继续|続ける
Bienvenue sur Kumo|Welcome to Kumo|Te damos la bienvenida a Kumo|Добро пожаловать в Kumo|欢迎使用 Kumo|Kumo へようこそ
Application créée par|App created by|Aplicación creada por|Автор приложения|应用开发者|開発者
Ajoute tes amis depuis l’onglet Amis. Ton serveur personnel est déjà prêt.|Add friends from the Friends tab. Your personal server is ready.|Añade a tus amigos en la pestaña Amigos. Tu servidor personal ya está listo.|Добавь друзей на вкладке «Друзья». Твой личный сервер уже готов.|在「好友」标签页添加好友。你的个人服务器已准备就绪。|「フレンド」タブからフレンドを追加しましょう。個人サーバーはすでに用意されています。
Commencer|Get started|Empezar|Начать|开始|始める
Soutenir Kumo|Support Kumo|Apoyar a Kumo|Поддержать Kumo|支持 Kumo|Kumo を応援する
Code privé|Private code|Código privado|Личный код|私人代码|専用コード
Code fondateur|Founder code|Código de fundador|Код основателя|创始人代码|創設者コード
Code fondateur facultatif|Founder code (optional)|Código de fundador (opcional)|Код основателя (необязательно)|创始人代码（可选）|創設者コード（任意）
Retour|Back|Volver|Назад|返回|戻る
Site officiel|Official website|Sitio oficial|Официальный сайт|官方网站|公式サイト
Compte existant|Existing account|Cuenta existente|Существующий аккаунт|已有账号|既存のアカウント
Mises à jour|Updates|Actualizaciones|Обновления|更新|アップデート
Mise à jour nécessaire|Update required|Actualización necesaria|Требуется обновление|需要更新|アップデートが必要です
Vérifier les mises à jour|Check for updates|Buscar actualizaciones|Проверить обновления|检查更新|更新を確認
Kumo est à jour|Kumo is up to date|Kumo está al día|Установлена последняя версия Kumo|Kumo 已是最新版本|Kumo は最新です
Recherche de la dernière version…|Checking for updates…|Buscando actualizaciones…|Проверка обновлений…|正在检查更新…|更新を確認中…
Connexion|Sign in|Iniciar sesión|Вход|登录|ログイン
Retrouve tes amis et tes salons.|Catch up with friends and visit your channels.|Vuelve a ver a tus amigos y tus canales.|Возвращайся к друзьям и каналам.|与好友和频道重新连接。|フレンドやチャンネルに戻りましょう。
Retrouve tes amis et tes salons sur tous tes appareils.|Access your friends and channels on any device.|Accede a tus amigos y canales en cualquier dispositivo.|Общайся с друзьями в своих каналах на любом устройстве.|在任意设备上访问好友和频道。|どの端末からでもフレンドやチャンネルにアクセスできます。
E-mail ou pseudo|Email or username|Correo o nombre de usuario|Почта или имя пользователя|邮箱或用户名|メールアドレスまたはユーザー名
Adresse e-mail|Email address|Correo electrónico|Электронная почта|电子邮箱|メールアドレス
ton@exemple.fr ou ton pseudo|you@example.com or username|tu@ejemplo.com o tu usuario|Почта или имя пользователя|邮箱或用户名|メールアドレスまたはユーザー名
Pseudo|Username|Usuario|Имя пользователя|用户名|ユーザー名
Ton pseudo|Your username|Tu nombre de usuario|Твоё имя пользователя|你的用户名|ユーザー名
Choisis un pseudo pour que tes amis te retrouvent.|Choose a username so friends can find you.|Elige un nombre de usuario para que tus amigos te encuentren.|Выбери имя пользователя, чтобы друзья могли тебя найти.|选择用户名，方便好友找到你。|フレンドが見つけられるようにユーザー名を選んでください。
Mot de passe|Password|Contraseña|Пароль|密码|パスワード
Mot de passe oublié ?|Forgot your password?|¿Olvidaste tu contraseña?|Забыли пароль?|忘记密码？|パスワードを忘れた場合
Mot de passe oublié|Forgot password|Recuperar contraseña|Восстановление пароля|找回密码|パスワードを再設定
Ton mot de passe|Your password|Tu contraseña|Твой пароль|你的密码|パスワードを入力
Afficher le mot de passe|Show password|Mostrar contraseña|Показать пароль|显示密码|パスワードを表示
Masquer le mot de passe|Hide password|Ocultar contraseña|Скрыть пароль|隐藏密码|パスワードを隠す
Confirmer le mot de passe|Confirm password|Confirmar contraseña|Подтверждение пароля|确认密码|パスワードの確認
Répète ton mot de passe|Repeat your password|Repite tu contraseña|Повтори пароль|再次输入密码|パスワードを再入力
8 caractères minimum|At least 8 characters|Mínimo 8 caracteres|Не менее 8 символов|至少 8 个字符|8 文字以上
Nouveau mot de passe|New password|Nueva contraseña|Новый пароль|新密码|新しいパスワード
Mot de passe actuel|Current password|Contraseña actual|Текущий пароль|当前密码|現在のパスワード
Confirmation|Confirmation|Confirmación|Подтверждение|确认|確認
Réinitialiser|Reset|Restablecer|Сбросить|重置|リセット
Se connecter|Sign in|Iniciar sesión|Войти|登录|ログイン
Pas encore de compte ?|New to Kumo?|¿No tienes cuenta?|Нет аккаунта?|没有账号？|アカウントをお持ちでない場合
Déjà un compte ?|Already have an account?|¿Ya tienes cuenta?|Уже есть аккаунт?|已有账号？|アカウントをお持ちの場合
Créer un compte|Create account|Crear una cuenta|Создать аккаунт|创建账号|アカウント作成
Créer mon compte|Create my account|Crear mi cuenta|Зарегистрироваться|创建我的账号|登録する
Se déconnecter|Sign out|Cerrar sesión|Выйти|退出登录|ログアウト
Utiliser le mode local|Use local mode|Usar el modo local|Локальный режим|使用本地模式|ローカルモードを使う
Mode local|Local mode|Modo local|Локальный режим|本地模式|ローカルモード
Se connecter en ligne|Sign in online|Conectarse en línea|Войти онлайн|在线登录|オンラインでログイン
Compte sur cet ordinateur|Account on this computer|Cuenta en este equipo|Аккаунт на этом компьютере|本机账号|このパソコンのアカウント
Utilise un compte enregistré sur ce PC.|Use an account saved on this computer.|Usa una cuenta guardada en este equipo.|Войди с аккаунтом на этом компьютере.|使用保存在本机的账号。|このパソコンに保存されたアカウントでログインしてください。
Identifiant ou mot de passe incorrect.|Incorrect username or password.|Usuario o contraseña incorrectos.|Неверное имя пользователя или пароль.|用户名或密码错误。|ユーザー名またはパスワードが違います。
Saisis une adresse e-mail valide.|Enter a valid email address.|Introduce un correo válido.|Введи действительный адрес почты.|请输入有效的邮箱地址。|正しいメールアドレスを入力してください。
Les mots de passe ne correspondent pas.|Passwords do not match.|Las contraseñas no coinciden.|Пароли не совпадают.|密码不一致。|パスワードが一致しません。
Ce pseudo est déjà utilisé.|That username is taken.|Este usuario ya existe.|Это имя уже занято.|该用户名已被使用。|このユーザー名は使用済みです。
Serveur inaccessible. Vérifie ta connexion.|Cannot reach the server. Check your connection.|No se puede acceder al servidor. Comprueba tu conexión.|Сервер недоступен. Проверь подключение.|无法访问服务器。请检查网络连接。|サーバーに接続できません。接続を確認してください。
Session terminée.|Session ended.|Sesión finalizada.|Сеанс завершён.|会话已结束。|セッションが終了しました。
Badge de langue|Language badge|Insignia de idioma|Языковой значок|语言徽章|言語バッジ
Choisis ta langue|Choose your language|Elige tu idioma|Выбери язык|选择语言|言語を選んでください
Français|French|Francés|Французский|法语|フランス語
Anglais|English|Inglés|Английский|英语|英語
Espagnol|Spanish|Español|Испанский|西班牙语|スペイン語
Russe|Russian|Ruso|Русский|俄语|ロシア語
Chinois|Chinese|Chino|Китайский|中文|中国語
Japonais|Japanese|Japonés|Японский|日语|日本語
Envoyer|Send|Enviar|Отправить|发送|送信
Enregistrer|Save|Guardar|Сохранить|保存|保存
Terminé|Done|Listo|Готово|完成|完了
Annuler|Cancel|Cancelar|Отмена|取消|キャンセル
Fermer|Close|Cerrar|Закрыть|关闭|閉じる
Réessayer|Try again|Reintentar|Повторить|重试|再試行
Modifier|Edit|Editar|Изменить|编辑|編集
Supprimer|Delete|Eliminar|Удалить|删除|削除
Confirmer|Confirm|Confirmar|Подтвердить|确认|確認
Ajouter|Add|Añadir|Добавить|添加|追加
Créer|Create|Crear|Создать|创建|作成
Rejoindre|Join|Unirse|Присоединиться|加入|参加
Copier|Copy|Copiar|Копировать|复制|コピー
Copié|Copied|Copiado|Скопировано|已复制|コピーしました
Retirer|Remove|Quitar|Убрать|移除|削除
Choisir|Choose|Elegir|Выбрать|选择|選択
Suivant|Next|Siguiente|Далее|下一步|次へ
Passer|Skip|Omitir|Пропустить|跳过|スキップ
Amis|Friends|Amigos|Друзья|好友|フレンド
Tous|All|Todos|Все|全部|すべて
En ligne|Online|En línea|В сети|在线|オンライン
Hors ligne|Offline|Sin conexión|Не в сети|离线|オフライン
Demandes|Requests|Solicitudes|Заявки|请求|申請
Reçues|Received|Recibidas|Входящие|收到的请求|受信
Envoyées|Sent|Enviadas|Исходящие|已发送|送信済み
Bloqués|Blocked|Bloqueados|Заблокированные|已屏蔽|ブロック中
Favoris|Favorites|Favoritos|Избранное|收藏|お気に入り
Messages privés|Direct messages|Mensajes privados|Личные сообщения|私信|ダイレクトメッセージ
Groupes|Groups|Grupos|Группы|群组|グループ
Créer un groupe|Create group|Crear grupo|Создать группу|创建群组|グループを作成
Ajouter un ami|Add friend|Añadir amigo|Добавить друга|添加好友|フレンド追加
Ajouter en ami|Add friend|Añadir amigo|Добавить в друзья|添加好友|フレンド追加
Envoyer une demande d’ami|Send friend request|Enviar solicitud de amistad|Отправить заявку в друзья|发送好友请求|フレンド申請を送る
Envoyer la demande|Send request|Enviar solicitud|Отправить заявку|发送请求|申請を送る
Pseudo de ton ami|Friend’s username|Usuario de tu amigo|Имя друга|好友用户名|フレンドのユーザー名
Pseudo exact de ton ami|Friend’s exact username|Nombre de usuario exacto|Точное имя друга|好友的完整用户名|フレンドの正確なユーザー名
Copier mon lien d’ami|Copy my friend link|Copiar mi enlace de amistad|Копировать ссылку для друзей|复制好友邀请链接|フレンド招待リンクをコピー
Accepter|Accept|Aceptar|Принять|接受|承認
Refuser|Decline|Rechazar|Отклонить|拒绝|拒否
Bloquer|Block|Bloquear|Заблокировать|屏蔽|ブロック
Débloquer|Unblock|Desbloquear|Разблокировать|取消屏蔽|ブロック解除
Personnaliser|Customize|Personalizar|Настроить|自定义|カスタマイズ
Mon espace|My space|Mi espacio|Моё пространство|我的空间|自分のスペース
Bienvenue|Welcome|Te damos la bienvenida|Добро пожаловать|欢迎|ようこそ
Envoie une demande d’ami pour démarrer une conversation.|Send a friend request to start a conversation.|Envía una solicitud de amistad para iniciar una conversación.|Отправь заявку в друзья, чтобы начать общение.|发送好友请求，开始聊天。|フレンド申請を送って会話を始めましょう。
Aucun ami en ligne|No friends online|No hay amigos en línea|Нет друзей в сети|暂无好友在线|オンラインのフレンドはいません
Aucune demande reçue|No incoming requests|Sin solicitudes recibidas|Нет входящих заявок|暂无收到的请求|受信した申請はありません
Aucune demande envoyée|No outgoing requests|Sin solicitudes enviadas|Нет исходящих заявок|暂无发送的请求|送信した申請はありません
Aucun compte bloqué|No blocked accounts|Sin cuentas bloqueadas|Нет заблокированных аккаунтов|暂无屏蔽账号|ブロック中のアカウントはありません
Voir tous mes amis|See all friends|Ver todos mis amigos|Все мои друзья|查看所有好友|全フレンドを表示
Rechercher|Search|Buscar|Поиск|搜索|検索
Chercher…|Search…|Buscar…|Поиск…|搜索…|検索…
Rechercher par pseudo…|Search by username…|Buscar por usuario…|Поиск по имени…|按用户名搜索…|ユーザー名で検索…
Message ou pseudo…|Message or username…|Mensaje o usuario…|Сообщение или имя…|消息或用户名…|メッセージまたはユーザー名…
Aucun résultat|No results|Sin resultados|Ничего не найдено|没有结果|結果なし
Effacer les filtres|Clear filters|Quitar filtros|Сбросить фильтры|清除筛选|フィルターを解除
Serveurs|Servers|Servidores|Серверы|服务器|サーバー
Salons|Channels|Canales|Каналы|频道|チャンネル
Membres|Members|Miembros|Участники|成员|メンバー
Paramètres du serveur|Server settings|Ajustes del servidor|Настройки сервера|服务器设置|サーバー設定
Paramètres du groupe|Group settings|Ajustes del grupo|Настройки группы|群组设置|グループ設定
Créer un serveur|Create server|Crear servidor|Создать сервер|创建服务器|サーバーを作成
Créer un salon|Create channel|Crear canal|Создать канал|创建频道|チャンネルを作成
Créer une catégorie|Create category|Crear categoría|Создать категорию|创建分类|カテゴリーを作成
Créer un rôle|Create role|Crear rol|Создать роль|创建角色|ロールを作成
Nom du serveur|Server name|Nombre del servidor|Название сервера|服务器名称|サーバー名
Nom du salon|Channel name|Nombre del canal|Название канала|频道名称|チャンネル名
Explorer les serveurs|Explore servers|Explorar servidores|Обзор серверов|探索服务器|サーバーを探す
Rejoindre par code|Join with code|Unirse con código|Войти по коду|通过邀请码加入|コードで参加
Inviter des amis|Invite friends|Invitar amigos|Пригласить друзей|邀请好友|フレンドを招待
En vocal|In voice chat|En llamada|В голосовом чате|语音中|通話中
Quitter le vocal|Leave voice chat|Salir de la llamada|Покинуть голосовой чат|退出语音|通話を終了
Couper le micro|Mute mic|Silenciar micrófono|Выключить микрофон|麦克风静音|マイクをミュート
Activer le micro|Unmute mic|Activar micrófono|Включить микрофон|打开麦克风|マイクをオン
Couper le son|Deafen|Silenciar sonido|Выключить звук|关闭声音|スピーカーをミュート
Activer le son|Enable sound|Activar sonido|Включить звук|开启声音|スピーカーをオン
Joindre une image|Attach image|Adjuntar imagen|Прикрепить изображение|添加图片|画像を添付
Ajouter un émoji|Add emoji|Añadir emoji|Добавить эмодзи|添加表情|絵文字を追加
Importer un GIF|Upload GIF|Subir un GIF|Загрузить GIF|上传 GIF|GIF をアップロード
Messages épinglés|Pinned messages|Mensajes fijados|Закреплённые сообщения|置顶消息|ピン留めしたメッセージ
Derniers messages|Latest messages|Últimos mensajes|Новые сообщения|最新消息|最新のメッセージ
Envoyer (Entrée)|Send (Enter)|Enviar (Intro)|Отправить (Enter)|发送（回车）|送信（Enter）
Envoyer un message à @|Message @|Enviar un mensaje a @|Написать @|发送消息给 @|メッセージを送信 @
Envoyer un message dans #|Message #|Enviar un mensaje en #|Написать в #|发送消息到 #|メッセージを送信 #
Écrire dans|Message|Escribir en|Написать в|发送消息到|メッセージを送信
Répondre|Reply|Responder|Ответить|回复|返信
Épingler|Pin|Fijar|Закрепить|置顶|ピン留め
Ajouter une réaction|Add reaction|Añadir reacción|Добавить реакцию|添加回应|リアクションを追加
Paramètres|Settings|Ajustes|Настройки|设置|設定
Compte|Account|Cuenta|Аккаунт|账号|アカウント
Mon compte|My account|Mi cuenta|Мой аккаунт|我的账号|マイアカウント
Général|General|General|Общие|常规|一般
Profil|Profile|Perfil|Профиль|个人资料|プロフィール
Mon profil|My profile|Mi perfil|Мой профиль|我的资料|マイプロフィール
Modifier le profil|Edit profile|Editar perfil|Изменить профиль|编辑资料|プロフィールを編集
Voir le profil|View profile|Ver perfil|Открыть профиль|查看资料|プロフィールを表示
Sécurité|Security|Seguridad|Безопасность|安全|セキュリティ
Confidentialité|Privacy|Privacidad|Конфиденциальность|隐私|プライバシー
Application|App|Aplicación|Приложение|应用|アプリ
Apparence|Appearance|Apariencia|Оформление|外观|外観
Messagerie|Messaging|Mensajes|Сообщения|消息|メッセージ
Notifications|Notifications|Notificaciones|Уведомления|通知|通知
Voix et son|Voice and audio|Voz y sonido|Голос и звук|语音与音频|音声とサウンド
Accessibilité|Accessibility|Accesibilidad|Доступность|辅助功能|アクセシビリティ
Raccourcis|Shortcuts|Atajos|Горячие клавиши|快捷键|ショートカット
Administration|Administration|Administración|Администрирование|管理|管理
Gestion|Management|Gestión|Управление|管理|管理
Comptes|Accounts|Cuentas|Аккаунты|账号|アカウント一覧
Espaces|Spaces|Espacios|Пространства|空间|スペース
Règles|Rules|Reglas|Правила|规则|ルール
Journal|Log|Registro|Журнал|日志|ログ
Demandes, activité et comptes bloqués|Requests, activity and blocked accounts|Solicitudes, actividad y cuentas bloqueadas|Заявки, активность и заблокированные аккаунты|请求、活动和已屏蔽账号|申請、アクティビティ、ブロック中のアカウント
Ce serveur|This server|Este servidor|Этот сервер|此服务器|このサーバー
Mes serveurs|My servers|Mis servidores|Мои серверы|我的服务器|マイサーバー
Créer ou rejoindre un espace avec tes amis|Create or join a space with friends|Crea un espacio con tus amigos o únete a uno|Создай пространство с друзьями или присоединись к нему|与好友创建或加入空间|フレンドとスペースを作成、または参加
Changer le mot de passe|Change password|Cambiar contraseña|Изменить пароль|更改密码|パスワードを変更
Fermer les autres sessions|Sign out of other sessions|Cerrar otras sesiones|Завершить другие сеансы|退出其他会话|他のセッションからログアウト
Chiffrement de bout en bout|End-to-end encryption|Cifrado de extremo a extremo|Сквозное шифрование|端到端加密|エンドツーエンド暗号化
Qui peut me contacter ?|Who can contact me?|¿Quién puede contactarme?|Кто может связаться со мной?|谁可以联系我？|連絡できる人
Recevoir des demandes d’amis|Allow friend requests|Recibir solicitudes de amistad|Получать заявки в друзья|接收好友请求|フレンド申請を受け取る
Comptes bloqués|Blocked accounts|Cuentas bloqueadas|Заблокированные аккаунты|已屏蔽账号|ブロック中のアカウント
Visibilité|Visibility|Visibilidad|Видимость|可见性|表示設定
Afficher ma présence|Show my presence|Mostrar mi estado|Показывать мой статус|显示在线状态|オンライン状態を表示
Afficher mon activité|Show my activity|Mostrar mi actividad|Показывать мою активность|显示我的活动|アクティビティを表示
Afficher quand j’écris|Show when I’m typing|Mostrar cuando escribo|Показывать, когда я печатаю|显示正在输入|入力中の表示
Choisir un thème|Choose theme|Elegir tema|Выбрать тему|选择主题|テーマを選択
Navigation sur cet appareil|Navigation on this device|Navegación en este dispositivo|Навигация на этом устройстве|本机导航|この端末のナビゲーション
Fond des discussions|Chat background|Fondo de chats|Фон чатов|聊天背景|チャットの背景
Interface|Interface|Interfaz|Интерфейс|界面|インターフェース
Thèmes et fonds|Themes and backgrounds|Temas y fondos|Темы и фоны|主题与背景|テーマと背景
Messages compacts|Compact messages|Mensajes compactos|Компактные сообщения|紧凑消息|メッセージをコンパクトに表示
Format 24 heures|24-hour clock|Formato de 24 horas|24-часовой формат|24 小时制|24 時間表示
Écriture|Writing|Escritura|Ввод|输入|入力
Envoyer avec Entrée|Send with Enter|Enviar con Intro|Отправлять по Enter|回车发送|Enter で送信
Contenu|Content|Contenido|Содержимое|内容|コンテンツ
Afficher les images|Show images|Mostrar imágenes|Показывать изображения|显示图片|画像を表示
Afficher les réactions|Show reactions|Mostrar reacciones|Показывать реакции|显示回应|リアクションを表示
Dans Kumo|In Kumo|En Kumo|В Kumo|Kumo 内|Kumo 内
Nouveaux messages|New messages|Mensajes nuevos|Новые сообщения|新消息|新着メッセージ
Aperçus des salons|Channel previews|Vistas previas de canales|Предпросмотр каналов|频道预览|チャンネルのプレビュー
Demandes d’amis|Friend requests|Solicitudes de amistad|Заявки в друзья|好友请求|フレンド申請
Son des messages|Message sound|Sonido de mensajes|Звук сообщений|消息提示音|メッセージ音
Écouter le son|Preview sound|Probar sonido|Прослушать звук|试听|試聴
Écoute|Listening|Escucha|Воспроизведение|收听|再生
Volume des participants|Participant volume|Volumen de participantes|Громкость участников|参与者音量|参加者の音量
Au prochain appel|On the next call|En la próxima llamada|При следующем звонке|下次通话|次の通話時
Rejoindre avec le micro coupé|Join muted|Entrar con el micrófono silenciado|Входить с выключенным микрофоном|加入时麦克风静音|マイクをミュートして参加
Annulation de l’écho|Echo cancellation|Cancelación de eco|Подавление эха|消除回声|エコー除去
Suppression du bruit|Noise suppression|Supresión de ruido|Шумоподавление|降噪|ノイズ抑制
Ajustement automatique du micro|Automatic mic gain|Ajuste automático del micrófono|Автонастройка микрофона|自动调节麦克风|マイク感度の自動調整
Lecture et mouvement|Reading and motion|Lectura y movimiento|Чтение и анимация|阅读和动效|読みやすさと動き
Texte plus grand|Larger text|Texto más grande|Крупный текст|放大文字|文字を大きくする
Contraste renforcé|High contrast|Contraste alto|Высокая контрастность|高对比度|ハイコントラスト
Réduire les animations|Reduce motion|Reducir movimiento|Меньше анимации|减少动画|アニメーションを減らす
Navigation|Navigation|Navegación|Навигация|导航|ナビゲーション
Nom d’utilisateur|Username|Nombre de usuario|Имя пользователя|用户名|ユーザー名
Bio|Bio|Biografía|О себе|简介|自己紹介
Quelques mots sur toi…|A little about you…|Unas palabras sobre ti…|Пара слов о себе…|简单介绍自己…|自己紹介を入力…
Statut|Status|Estado|Статус|状态|ステータス
Visible|Online|En línea|В сети|在线|オンライン
Invisible|Invisible|Invisible|Невидимый|隐身|オフライン表示
Ne pas déranger|Do not disturb|No molestar|Не беспокоить|请勿打扰|取り込み中
Absent(e)|Away|Ausente|Отошёл|离开|退席中
Travail|Working|Trabajando|За работой|工作中|作業中
Changer de statut|Change status|Cambiar estado|Изменить статус|更改状态|ステータス変更
Aperçu du profil|Profile preview|Vista previa del perfil|Предпросмотр профиля|资料预览|プロフィールのプレビュー
Photo de profil|Profile picture|Foto de perfil|Фото профиля|头像|プロフィール画像
Bannière|Banner|Banner|Баннер|横幅|バナー
Couleur de fond|Background color|Color de fondo|Цвет фона|背景色|背景色
Deuxième couleur|Second color|Segundo color|Второй цвет|第二种颜色|2 色目
Contour du portrait|Avatar shape|Forma del avatar|Форма аватара|头像形状|アバターの形
Cercle|Circle|Círculo|Круг|圆形|円形
Arrondi|Rounded|Redondeado|Скруглённый|圆角|角丸
Carré|Square|Cuadrado|Квадрат|方形|正方形
Recadrer la bannière|Crop banner|Recortar banner|Обрезать баннер|裁剪横幅|バナーを調整
À propos|About|Acerca de|О себе|关于|プロフィール
Note personnelle|Personal note|Nota personal|Личная заметка|个人备注|個人メモ
Visible par toi uniquement|Only visible to you|Solo tú puedes verla|Видно только тебе|仅自己可见|自分にのみ表示
Enregistrer la note|Save note|Guardar nota|Сохранить заметку|保存备注|メモを保存
Inscription|Joined|Registro|Регистрация|注册时间|登録日
Collection de badges|Badge collection|Colección de insignias|Коллекция значков|徽章收藏|バッジコレクション
Ancienneté|Membership duration|Antigüedad|Стаж|注册时长|登録期間
Bêta-testeur|Beta tester|Probador beta|Бета-тестер|测试用户|ベータテスター
Activité|Activity|Actividad|Активность|活动|アクティビティ
Mon temps sur Kumo|My time on Kumo|Mi tiempo en Kumo|Моё время в Kumo|我的 Kumo 使用时间|Kumo の利用時間
7 jours|7 days|7 días|7 дней|7 天|7 日間
30 jours|30 days|30 días|30 дней|30 天|30 日間
Total|Total|Total|Всего|总计|合計
En ce moment chez mes amis|What friends are doing|Actividad de mis amigos|Чем заняты друзья|好友动态|フレンドの近況
Mon activité en direct|My live activity|Mi actividad en directo|Моя текущая активность|我的实时活动|現在のアクティビティ
Données sur cet appareil|Data on this device|Datos en este dispositivo|Данные на этом устройстве|本机数据|この端末のデータ
Mon compte en chiffres|My account stats|Estadísticas de mi cuenta|Статистика аккаунта|账号统计|アカウント統計
Connexion indisponible|Connection unavailable|Conexión no disponible|Нет подключения|连接不可用|接続できません
Envoyer le lien|Send link|Enviar enlace|Отправить ссылку|发送链接|リンクを送信
Vérifie ta messagerie|Check your inbox|Revisa tu correo|Проверь почту|请查收邮件|メールを確認してください
Mot de passe modifié|Password changed|Contraseña actualizada|Пароль изменён|密码已更改|パスワードを変更しました
L’envoi de liens de récupération n’est pas encore disponible. Aucun e-mail n’a été envoyé.|Recovery links are not available yet. No email was sent.|Los enlaces de recuperación aún no están disponibles. No se ha enviado ningún correo.|Восстановление по ссылке пока недоступно. Письмо не отправлено.|暂时无法发送恢复链接。未发送邮件。|再設定リンクはまだ利用できません。メールは送信されていません。
Demande un lien de réinitialisation valable 15 minutes.|Request a reset link valid for 15 minutes.|Solicita un enlace de restablecimiento válido por 15 minutos.|Запроси ссылку для сброса пароля. Она действует 15 минут.|申请密码重置链接，有效期为 15 分钟。|15 分間有効な再設定リンクをリクエストしてください。
Si ce compte peut être récupéré, tu recevras un lien à usage unique.|If recovery is available for this account, you’ll receive a single-use link.|Si se puede recuperar esta cuenta, recibirás un enlace de un solo uso.|Если аккаунт можно восстановить, ты получишь одноразовую ссылку.|如果该账号可以恢复，你将收到一次性链接。|復旧可能なアカウントには、1 回限りのリンクが届きます。
Toutes les sessions seront fermées. La phrase secrète de tes messages privés reste la même.|This signs you out everywhere. Your direct message passphrase stays the same.|Se cerrarán todas las sesiones. La frase de tus mensajes privados no cambiará.|Все сеансы будут завершены. Секретная фраза личных сообщений останется прежней.|所有会话将退出。私信密语不会更改。|すべてのセッションが終了します。DM のパスフレーズは変わりません。
Tu peux te reconnecter avec ton nouveau mot de passe.|Sign in again with your new password.|Vuelve a iniciar sesión con tu nueva contraseña.|Войди с новым паролем.|请使用新密码重新登录。|新しいパスワードでログインしてください。
Les dons ne sont pas ouverts pour le moment.|Donations are not open yet.|Las donaciones aún no están disponibles.|Пожертвования пока недоступны.|暂未开放捐赠。|現在、寄付は受け付けていません。
Un coup de pouce pour l’hébergement et le développement de Kumo.|Help cover hosting and development for Kumo.|Ayuda con el alojamiento y el desarrollo de Kumo.|Поддержи хостинг и разработку Kumo.|支持 Kumo 的托管和开发。|Kumo のホスティングと開発を支援しましょう。
Les cœurs apparaissent près de ton pseudo selon le total de tes dons en euros.|Hearts appear next to your username based on your total donations in euros.|Los corazones junto a tu nombre dependen del total donado en euros.|Число сердечек рядом с именем зависит от общей суммы пожертвований в евро.|用户名旁的爱心数量取决于欧元捐赠总额。|寄付の合計額（ユーロ）に応じて名前の横にハートが付きます。
Montant en euros|Amount in euros|Importe en euros|Сумма в евро|金额（欧元）|金額（ユーロ）
Préparer le don|Prepare donation|Preparar donación|Подготовить пожертвование|准备捐赠|寄付の準備
Continuer sur Stripe ↗|Continue to Stripe ↗|Continuar en Stripe ↗|Перейти в Stripe ↗|前往 Stripe ↗|Stripe に進む ↗
Aucune bio.|No bio yet.|Sin biografía.|Нет описания.|暂无简介。|自己紹介はありません。
Nouveau|New|Nuevo|Новичок|新成员|新規
Allemand|German|Alemán|Немецкий|德语|ドイツ語
Italien|Italian|Italiano|Итальянский|意大利语|イタリア語
Portugais|Portuguese|Portugués|Португальский|葡萄牙语|ポルトガル語
Néerlandais|Dutch|Neerlandés|Нидерландский|荷兰语|オランダ語
Polonais|Polish|Polaco|Польский|波兰语|ポーランド語
Turc|Turkish|Turco|Турецкий|土耳其语|トルコ語
Ukrainien|Ukrainian|Ucraniano|Украинский|乌克兰语|ウクライナ語
Arabe|Arabic|Árabe|Арабский|阿拉伯语|アラビア語
Coréen|Korean|Coreano|Корейский|韩语|韓国語
Hindi|Hindi|Hindi|Хинди|印地语|ヒンディー語
Sur Kumo|On Kumo|En Kumo|В Kumo|使用 Kumo|Kumo の利用
Musique|Music|Música|Музыка|音乐|音楽
Jeux|Games|Juegos|Игры|游戏|ゲーム
En stream|Streaming|En directo|Трансляция|直播中|配信中
Chiffrement de bout en bout ?|End-to-end encryption?|¿Cifrado de extremo a extremo?|Сквозное шифрование?|使用端到端加密？|エンドツーエンド暗号化を使いますか？
Oui, chiffrer les messages|Yes, encrypt messages|Sí, cifrar los mensajes|Да, шифровать сообщения|是，加密消息|はい、メッセージを暗号化
Non, proposer le mode sans chiffrement|No, suggest unencrypted chat|No, proponer un chat sin cifrar|Нет, предложить чат без шифрования|否，提议不加密聊天|いいえ、暗号化なしのチャットを提案
Accepter le mode sans chiffrement|Accept unencrypted chat|Aceptar el chat sin cifrar|Согласиться на чат без шифрования|接受未加密聊天|暗号化なしで同意
Rester en mode chiffré|Keep encryption on|Mantener el cifrado|Сохранить шифрование|保持加密|暗号化を維持
Continuer sans chiffrement sur cet appareil|Continue without encryption on this device|Continuar sin cifrar en este dispositivo|Продолжить без шифрования на этом устройстве|在此设备上继续不加密聊天|この端末で暗号化なしで続ける
Annuler la proposition|Cancel proposal|Cancelar propuesta|Отменить предложение|取消提议|提案を取り消す
Sans chiffrement de bout en bout · Le serveur peut lire ce fil.|No end-to-end encryption · The server can read this chat.|Sin cifrado de extremo a extremo · El servidor puede leer este chat.|Без сквозного шифрования · Сервер может читать этот чат.|未采用端到端加密，服务器可读取此聊天。|エンドツーエンド暗号化なし。サーバーはこの会話を読めます。
Avec le chiffrement, chacun utilise sa propre phrase secrète. Sans lui, Kumo peut lire les textes et images. Ce mode exige votre accord à tous les deux.|With encryption, each person uses their own passphrase. Without it, Kumo can read text and images. Both people must agree to this mode.|Con el cifrado, cada persona usa su propia frase secreta. Sin él, Kumo puede leer textos e imágenes. Ambos deben aceptar este modo.|При шифровании каждый использует свою секретную фразу. Без него Kumo может читать тексты и видеть изображения. На это должны согласиться оба собеседника.|启用加密后，双方各自使用自己的密语。若不加密，Kumo 可查看文字和图片。此模式需要双方同意。|暗号化では各自が専用のパスフレーズを使います。暗号化しない場合、Kumo は文章や画像を閲覧できます。このモードには双方の同意が必要です。
Vérifie que tu es sur le bon serveur Kumo ou essaie ton pseudo.|Check the Kumo server or try your username.|Comprueba el servidor de Kumo o prueba tu usuario.|Проверь сервер Kumo или попробуй имя пользователя.|请检查 Kumo 服务器或使用用户名。|Kumo サーバーを確認するか、ユーザー名でお試しください。
`
    .trim()
    .split('\n')
    .map((line) => line.split('|'));
  const entries = new Map(rows.map((row) => [row[0], row]));
  // Lignes « fr|en|es|ru|zh|ja » apportées par les fichiers de dist/lang.
  function add(text) {
    for (const line of text.trim().split('\n')) {
      const row = line.trim().split('|');
      if (row.length === locales.length) entries.set(row[0], row);
    }
    if (current) scan(document.body);
  }
  // Messages contenant une valeur : « {n} » et « {liste} » n'acceptent que des nombres, « {libelle} »
  // qu'un libellé du dictionnaire. Un texte saisi par un membre ne peut donc pas être reconnu.
  const models = [];
  const shapes = { n: '(\\d+)', liste: '([\\d, ]+)', libelle: '([^·]+)' };
  function addMessages(list) {
    for (const model of list) {
      const names = [];
      const pattern = model.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{(\w+)\}/g, (_, name) => {
        names.push(name);
        return shapes[name];
      });
      models.push({ model, names, pattern: new RegExp('^' + pattern + '$') });
    }
  }
  let current = 0;
  try {
    current = Math.max(0, locales.indexOf(localStorage.getItem('kumo.locale')));
  } catch {}
  const t = (french) => entries.get(french)?.[current] || french;
  // Message d'erreur du serveur ou de l'interface, au moment de l'affichage.
  function message(text) {
    if (!current || entries.has(text)) return t(text);
    for (const { model, names, pattern } of models) {
      const values = pattern.exec(text)?.slice(1);
      if (!values || names.some((name, i) => name === 'libelle' && !entries.has(values[i]))) continue;
      return t(model).replace(/\{(\w+)\}/g, (_, name) => {
        const value = values[names.indexOf(name)];
        return name === 'libelle' ? t(value) : value;
      });
    }
    return text;
  }
  // Liste blanche de libellés, jamais de traduction globale du contenu du document.
  const textTargets = [
    '#gate :is(h1,h2,u,label,summary,button,a,p,.alpha-light,#location,#ask,.alpha-locale span)',
    '#upgrade :is(button,h2)',
    '[data-i18n]',
    '[data-i18n] :is(button,h2,label,p)',
    '#kf-inbox .cut',
    '.kf-title h1',
    '.kf-section-title > :is(button,span)',
    '.kf-tabs button',
    '.kf-requests-kind button',
    '.kf-welcome > :is(h2,p)',
    '.kf-blank > :is(h2,p)',
    '#kf-quick span',
    '.kf-welcome .home-actions button',
    '.kf-stars-only span',
    '.kf-accept span',
    '[data-act=kg-new] span',
    '[data-act=search] span',
    '[data-copy-friend]',
    '[data-switch-mode]',
    'button:is([data-act=kg-new],[data-act=add-friend],[data-act=kf-unblock],[data-act=request-profile],[data-act=custom-profile],[data-act=friend-tab],[data-act=kf-clear],[data-act=cancel-request],[data-act=bottom],[data-act=gif],[data-act=add-member])',
    '#call strong',
    '.alpha-locale span',
    '.st-brand',
    '.pf-acts [data-pref]',
    '.pf-main .st-intro',
    '.pf-badge',
    '.mail-menu [data-account]',
    '#dm-lock > :is(div,button)',
    '#settings nav :is(button,small)',
    '#settings header h2',
    '#settings .alpha-locale span',
    '#settings :is([data-act=logout],button[data-pref],.st-scene span,.ad-tabs button)',
    '#settings .st-inner:not(:has(.ad-tabs)) :is(.st-section > h3,.st-set .st-desc > strong,.st-set .st-desc > small,.st-intro)',
    '#profile-form :is(label,legend,.st-caption,.st-save button)',
    '#pf-status option',
    '#pf-shape option',
    '#pf-langue option',
    '#langue option',
    '.pf-gallery :is(h2,h3,[data-achievement])',
    '.pf-status-menu button',
    '.pf-meta',
    '.pf-meta button',
    '.pf-columns h3',
    '.pf-note :is(button,label,small)',
    '#modal :is(.form-actions button,label.field,.modal-head h2,#form-error)',
    '.mail-card :is(.hint,.alpha-support p,a.primary)',
    '#top .topic h1:not(.cut)',
    '.ka-heading h2',
    '[data-ka-period]',
    '[data-ka-key] span',
    '[data-ka-privacy]',
    '.ka-toggle strong',
    '.sp-check',
    '.option:is([data-act^=th-],[data-act=reply],[data-act=pin],[data-act=copy],[data-act=edit],[data-act=delete])',
    '#settings [data-keys-reset]',
    '#toast',
    '#form-error',
    '#gate .kc-remember :is(span,small)',
    '#kv-peer :is(h3,p,strong,small,b,button)',
    '#modal :is(p.hint,button.wide,.release strong)',
    '#upgrade h2',
    '#ka-start-screen',
    '#members .category',
    '.add-first',
    '#call > small',
    '#popover > :is(h3,p.hint)',
    '.kf-side-empty',
    '.kf-side-empty button',
    '#modal #results p.hint',
    '.kf-section > h2',
    '.theme-login span',
  ].join(',');
  const attrTargets = [
    '#gate',
    '#timeline',
    '#upgrade',
    '#settings',
    '#sidebar',
    '#members',
    '#servers',
    'input[placeholder]',
    'textarea[placeholder]',
    'button.icon:not([data-act=server])',
    '#kv-peer input',
    '#ka-viewer select',
    'button.tile:not([data-act=server])',
    '.send',
    '.th-send',
    '.my-profile',
    '.pf-status-menu summary',
    'button:is([data-act=kg-new],[data-act=search],[data-act=add-friend],[data-act=accept])',
    '.kf-tabs,.kf-requests-kind,.kf-stars-only,.kf-portrait,#kf-quick button,.theme-login',
  ].join(',');
  const ignore =
    'script,style,svg,[data-locale],[data-alpha-locale],.username,.pf-bio,.pf-pronouns,.user-text,.pf-presence,.pf-local-roles,.sp-cover,.ad-event,.reference,.result,#messages,.friend-bio,[contenteditable=true],[translate=no]';
  const original = new WeakMap();
  function translate(source, node, key) {
    const clean = source.trim();
    if (!current || !clean) return source;
    let value = node.matches('#toast,#form-error,#auth-error') ? message(clean) : t(clean);
    const authError = 'Identifiant ou mot de passe incorrect.';
    if (node.id === 'auth-error' && clean.startsWith(authError + ' ')) {
      value = t(authError) + ' ' + t(clean.slice(authError.length + 1));
    } else if (node.matches('#pf-langue option,#langue option')) {
      const [name, code] = clean.split(' · ');
      if (code) value = t(name) + ' · ' + code;
    }
    return value === clean ? source : source.replace(clean, () => value);
  }
  function update(node, key) {
    const isText = !key;
    const value = isText ? node.data : node.getAttribute(key);
    if (!value) return;
    const record = original.get(node) || {};
    const before = record[key];
    let source = before?.shown === value ? before.source : value;
    if (isText && node.parentElement.matches('.alpha-locale span')) source = 'Langue';
    const shown = translate(source, isText ? node.parentElement : node, key);
    if (shown === value) return;
    if (isText) node.data = shown;
    else node.setAttribute(key, shown);
    record[key] = { source, shown };
    original.set(node, record);
  }
  function localize(el) {
    if (!el || !el.isConnected || el.closest(ignore)) return;
    if (el.matches(textTargets))
      for (const node of el.childNodes) if (node.nodeType === Node.TEXT_NODE) update(node, '');
    if (el.matches(attrTargets)) for (const key of ['aria-label', 'placeholder', 'title']) update(el, key);
  }
  const targets = textTargets + ',' + attrTargets;
  function scan(root) {
    if (root.nodeType === Node.TEXT_NODE) return localize(root.parentElement);
    if (root.nodeType !== Node.ELEMENT_NODE || !root.isConnected || root.closest(ignore)) return;
    localize(root);
    for (const child of root.querySelectorAll(targets)) localize(child);
  }
  const observer = new MutationObserver((changes) => {
    if (!current) return;
    const nodes = new Set();
    for (const m of changes) {
      if (m.type === 'childList') for (const node of m.addedNodes) nodes.add(node);
      else nodes.add(m.target);
    }
    for (const node of nodes) scan(node);
  });
  const observe = () =>
    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ['placeholder', 'aria-label', 'title'],
      childList: true,
      characterData: true,
      subtree: true,
    });
  function set(code) {
    if (!locales.includes(code)) return;
    try {
      localStorage.setItem('kumo.locale', code);
    } catch {}
    current = locales.indexOf(code);
    observer.disconnect();
    document.documentElement.lang = code;
    for (const select of document.querySelectorAll('[data-alpha-locale]')) select.value = code;
    scan(document.body);
    if (current) observe();
  }
  document.documentElement.lang = locales[current];
  if (current) {
    scan(document.body);
    observe();
  }
  return {
    set,
    add,
    addMessages,
    message,
    t,
    get code() {
      return locales[current];
    },
  };
})();
