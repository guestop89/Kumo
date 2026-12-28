'use strict';
// Textes du compte, des messages privés chiffrés, des mises à jour et de la voix.
KumoI18n.add(`
Rester connecté|Stay signed in|Mantener la sesión iniciada|Оставаться в системе|保持登录|ログインしたままにする
À décocher sur un appareil partagé|Untick on a shared device|Desmarca la casilla en un dispositivo compartido|Сними галочку на общем устройстве|在共用设备上请取消勾选|共用の端末ではオフにしてください
Trousseau du système indisponible. Kumo redemandera ton mot de passe à la prochaine ouverture.|The system keychain is unavailable. Kumo will ask for your password next time it opens.|El llavero del sistema no está disponible. Kumo volverá a pedir tu contraseña la próxima vez.|Системное хранилище ключей недоступно. При следующем запуске Kumo снова спросит пароль.|系统钥匙串不可用。下次打开 Kumo 时需要重新输入密码。|システムのキーチェーンを利用できません。次回の起動時にもう一度パスワードが必要です。
Connexion au serveur impossible.|Can't connect to the server.|No se puede conectar con el servidor.|Не удалось подключиться к серверу.|无法连接服务器。|サーバーに接続できません。
Connexion au serveur impossible. Vérifie ta connexion et réessaie.|Can't connect to the server. Check your connection and try again.|No se puede conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.|Не удалось подключиться к серверу. Проверь соединение и повтори попытку.|无法连接服务器。请检查网络后重试。|サーバーに接続できません。接続を確認して、もう一度お試しください。
La connexion nécessite HTTPS, localhost ou l’application installée.|Signing in requires HTTPS, localhost or the installed app.|Para iniciar sesión necesitas HTTPS, localhost o la aplicación instalada.|Для входа нужен HTTPS, localhost или установленное приложение.|登录需要 HTTPS、localhost 或已安装的应用。|ログインには HTTPS、localhost、またはインストール版アプリが必要です。
Paramètres de connexion refusés. Vérifie l’adresse du serveur.|Sign-in settings rejected. Check the server address.|Parámetros de conexión rechazados. Comprueba la dirección del servidor.|Параметры входа отклонены. Проверь адрес сервера.|登录参数被拒绝。请检查服务器地址。|ログイン設定を拒否しました。サーバーのアドレスを確認してください。
Preuve de connexion invalide.|Invalid sign-in proof.|Prueba de conexión no válida.|Недействительное подтверждение входа.|登录凭证无效。|ログインの証明が無効です。
Mot de passe invalide.|Invalid password.|Contraseña no válida.|Недопустимый пароль.|密码无效。|パスワードが無効です。
Mot de passe actuel incorrect.|Current password is incorrect.|La contraseña actual no es correcta.|Текущий пароль неверен.|当前密码不正确。|現在のパスワードが正しくありません。
Mot de passe du compte|Account password|Contraseña de la cuenta|Пароль аккаунта|账号密码|アカウントのパスワード
Choisis un mot de passe de 8 à 256 caractères.|Choose a password of 8 to 256 characters.|Elige una contraseña de 8 a 256 caracteres.|Придумай пароль от 8 до 256 символов.|请设置 8 到 256 个字符的密码。|8〜256文字のパスワードを設定してください。
Ce compte est déjà à jour.|This account is already up to date.|Esta cuenta ya está actualizada.|Этот аккаунт уже обновлён.|此账号已是最新。|このアカウントは更新済みです。
Ce compte est banni de ce serveur Kumo.|This account is banned from this Kumo server.|Esta cuenta está expulsada de este servidor Kumo.|Этот аккаунт заблокирован на этом сервере Kumo.|此账号已被该 Kumo 服务器封禁。|このアカウントはこの Kumo サーバーから追放されています。
Cette adresse e-mail est déjà associée à un compte.|This email address is already linked to an account.|Este correo ya está asociado a una cuenta.|Этот адрес уже привязан к аккаунту.|此邮箱已绑定账号。|このメールアドレスは既に使われています。
Vérifie la nouvelle adresse pour remplacer l’ancienne.|Verify the new address to replace the old one.|Verifica la nueva dirección para sustituir la anterior.|Подтверди новый адрес, чтобы заменить старый.|请先验证新邮箱再替换旧邮箱。|新しいアドレスを確認すると変更できます。
Action inconnue.|Unknown action.|Acción desconocida.|Неизвестное действие.|未知操作。|不明な操作です。
Actualise Kumo pour continuer.|Refresh Kumo to continue.|Actualiza Kumo para continuar.|Обнови Kumo, чтобы продолжить.|请刷新 Kumo 后继续。|続けるには Kumo を再読み込みしてください。
Trop de tentatives. Réessaie dans une minute.|Too many attempts. Try again in a minute.|Demasiados intentos. Inténtalo de nuevo en un minuto.|Слишком много попыток. Повтори через минуту.|尝试次数过多。请一分钟后再试。|試行回数が多すぎます。1分後にもう一度お試しください。
Trop de demandes. Réessaie dans quelques secondes.|Too many requests. Try again in a few seconds.|Demasiadas solicitudes. Inténtalo en unos segundos.|Слишком много запросов. Повтори через несколько секунд.|请求过多。请几秒后再试。|リクエストが多すぎます。数秒後にもう一度お試しください。
Connexion requise.|Sign-in required.|Debes iniciar sesión.|Нужно войти.|需要登录。|ログインが必要です。
Opération indisponible.|Operation unavailable.|Operación no disponible.|Операция недоступна.|操作不可用。|この操作は利用できません。
Sessions fermées, mais non enregistrées. Réessaie.|Sessions closed but not saved. Try again.|Sesiones cerradas, pero sin guardar. Inténtalo de nuevo.|Сеансы закрыты, но не сохранены. Повтори.|会话已关闭但未保存。请重试。|セッションは終了しましたが保存できませんでした。もう一度お試しください。
Reconnecte-toi puis réessaie.|Sign in again, then retry.|Vuelve a iniciar sesión e inténtalo de nuevo.|Войди заново и повтори попытку.|请重新登录后再试。|ログインし直してからお試しください。
Impossible de fermer la session. Réessaie.|Couldn't sign out. Try again.|No se pudo cerrar la sesión. Inténtalo de nuevo.|Не удалось выйти. Повтори попытку.|无法退出登录。请重试。|ログアウトできません。もう一度お試しください。
Code incorrect ou expiré. Demande un nouveau code si nécessaire.|Wrong or expired code. Request a new one if needed.|Código incorrecto o caducado. Pide uno nuevo si hace falta.|Неверный или просроченный код. При необходимости запроси новый.|验证码错误或已过期。如有需要请重新获取。|コードが違うか期限切れです。必要なら再発行してください。
Attends une minute avant de demander un autre code.|Wait a minute before requesting another code.|Espera un minuto antes de pedir otro código.|Подожди минуту перед запросом нового кода.|请等一分钟再获取新验证码。|次のコードは1分後にリクエストできます。
Limite d’envoi atteinte. Réessaie plus tard.|Sending limit reached. Try again later.|Límite de envíos alcanzado. Inténtalo más tarde.|Достигнут предел отправки. Повтори позже.|已达发送上限。请稍后再试。|送信の上限に達しました。後でお試しください。
L’envoi d’e-mails n’est pas configuré.|Email sending isn't set up.|El envío de correos no está configurado.|Отправка почты не настроена.|尚未配置邮件发送。|メール送信が設定されていません。
Impossible d’envoyer le code. Vérifie la configuration SMTP puis réessaie.|Couldn't send the code. Check the SMTP settings and try again.|No se pudo enviar el código. Revisa la configuración SMTP e inténtalo de nuevo.|Не удалось отправить код. Проверь настройки SMTP и повтори.|无法发送验证码。请检查 SMTP 设置后重试。|コードを送信できません。SMTP 設定を確認してお試しください。
Saisis le code du propriétaire affiché par le serveur.|Enter the owner code shown by the server.|Introduce el código de propietario que muestra el servidor.|Введи код владельца, показанный сервером.|请输入服务器显示的所有者代码。|サーバーに表示された所有者コードを入力してください。
Ajoute ton adresse e-mail avant de continuer.|Add your email address before continuing.|Añade tu correo antes de continuar.|Добавь адрес почты, чтобы продолжить.|请先添加邮箱再继续。|続ける前にメールアドレスを追加してください。
Adresse e-mail requise.|Email address required.|Se necesita un correo electrónico.|Нужен адрес почты.|需要邮箱地址。|メールアドレスが必要です。
Stockage local indisponible.|Local storage unavailable.|Almacenamiento local no disponible.|Локальное хранилище недоступно.|本地存储不可用。|ローカル保存領域を利用できません。
Enregistrement impossible.|Couldn't save.|No se pudo guardar.|Не удалось сохранить.|无法保存。|保存できません。
Serveur inaccessible. Réessaie.|Server unreachable. Try again.|Servidor inaccesible. Inténtalo de nuevo.|Сервер недоступен. Повтори попытку.|无法访问服务器。请重试。|サーバーに接続できません。もう一度お試しください。
Ce mot de passe n’ouvre pas tes messages privés.|This password doesn't open your direct messages.|Esta contraseña no abre tus mensajes privados.|Этот пароль не открывает твои личные сообщения.|此密码无法打开你的私信。|このパスワードではダイレクトメッセージを開けません。
Saisis aussi ton mot de passe.|Enter your password too.|Introduce también tu contraseña.|Введи также свой пароль.|请同时输入密码。|パスワードも入力してください。
Clé indisponible. Réessaie.|Key unavailable. Try again.|Clave no disponible. Inténtalo de nuevo.|Ключ недоступен. Повтори попытку.|密钥不可用。请重试。|鍵を利用できません。もう一度お試しください。
La clé a changé. Actualise Kumo.|The key has changed. Refresh Kumo.|La clave ha cambiado. Actualiza Kumo.|Ключ изменился. Обнови Kumo.|密钥已更改。请刷新 Kumo。|鍵が変わりました。Kumo を再読み込みしてください。
Coffre invalide.|Invalid key vault.|Caja de claves no válida.|Недействительное хранилище ключей.|密钥保管库无效。|鍵の保管庫が無効です。
Clé de secours invalide.|Invalid recovery key.|Clave de recuperación no válida.|Недействительный ключ восстановления.|恢复密钥无效。|復旧キーが無効です。
Identifiant ou clé de secours incorrect.|Incorrect username or recovery key.|Usuario o clave de recuperación incorrectos.|Неверное имя или ключ восстановления.|用户名或恢复密钥不正确。|ユーザー名または復旧キーが正しくありません。
Tes messages privés ont changé de protection. Réessaie.|Your direct message protection has changed. Try again.|La protección de tus mensajes privados ha cambiado. Inténtalo de nuevo.|Защита твоих личных сообщений изменилась. Повтори попытку.|你的私信保护方式已更改。请重试。|ダイレクトメッセージの保護が変わりました。もう一度お試しください。
Messages privés|Direct messages|Mensajes privados|Личные сообщения|私信|ダイレクトメッセージ
Message verrouillé|Locked message|Mensaje bloqueado|Сообщение заблокировано|消息已锁定|ロックされたメッセージ
🔒 Message verrouillé|🔒 Locked message|🔒 Mensaje bloqueado|🔒 Сообщение заблокировано|🔒 消息已锁定|🔒 ロックされたメッセージ
Ancienne clé nécessaire|Needs an older key|Requiere una clave anterior|Нужен старый ключ|需要旧密钥|以前の鍵が必要です
Impossible de vérifier ce message|Couldn't verify this message|No se pudo verificar este mensaje|Не удалось проверить сообщение|无法验证此消息|このメッセージを確認できません
Les MP chiffrés nécessitent HTTPS, localhost ou l’application installée.|Encrypted messages require HTTPS, localhost or the installed app.|Los mensajes cifrados necesitan HTTPS, localhost o la aplicación instalada.|Для зашифрованных сообщений нужен HTTPS, localhost или приложение.|加密私信需要 HTTPS、localhost 或已安装的应用。|暗号化メッセージには HTTPS、localhost、またはアプリが必要です。
Saisis ton mot de passe pour activer tes messages privés.|Enter your password to turn on direct messages.|Introduce tu contraseña para activar tus mensajes privados.|Введи пароль, чтобы включить личные сообщения.|输入密码以启用私信。|パスワードを入力してダイレクトメッセージを有効にしてください。
Saisis ton mot de passe pour ouvrir tes messages privés.|Enter your password to open your direct messages.|Introduce tu contraseña para abrir tus mensajes privados.|Введи пароль, чтобы открыть личные сообщения.|输入密码以打开私信。|パスワードを入力してダイレクトメッセージを開いてください。
Déverrouille tes messages privés avec ton mot de passe.|Unlock your direct messages with your password.|Desbloquea tus mensajes privados con tu contraseña.|Открой личные сообщения своим паролем.|用密码解锁你的私信。|パスワードでダイレクトメッセージのロックを解除してください。
Déverrouille tes messages privés une dernière fois avec ta phrase secrète.|Unlock your direct messages one last time with your passphrase.|Desbloquea tus mensajes privados por última vez con tu frase secreta.|Открой личные сообщения секретной фразой в последний раз.|请最后一次用密语解锁私信。|最後に一度だけ、合言葉でロックを解除してください。
Ton ami doit se connecter une fois pour recevoir des messages chiffrés.|Your friend needs to sign in once to receive encrypted messages.|Tu amigo debe iniciar sesión una vez para recibir mensajes cifrados.|Другу нужно один раз войти, чтобы получать зашифрованные сообщения.|你的朋友需要登录一次才能接收加密消息。|友だちが一度ログインすると、暗号化メッセージを受け取れます。
La clé de sécurité de ton ami a changé.|Your friend's security key has changed.|La clave de seguridad de tu amigo ha cambiado.|Ключ безопасности друга изменился.|你朋友的安全密钥已更改。|友だちのセキュリティキーが変わりました。
Clé de contact indisponible.|Contact key unavailable.|Clave del contacto no disponible.|Ключ контакта недоступен.|联系人密钥不可用。|相手の鍵を利用できません。
Confirme le mode sans chiffrement sur cet appareil.|Confirm unencrypted mode on this device.|Confirma el modo sin cifrado en este dispositivo.|Подтверди режим без шифрования на этом устройстве.|请在此设备上确认未加密模式。|この端末で暗号化なしのモードを確認してください。
Vérifie à nouveau l’empreinte de cette conversation.|Check this conversation's code again.|Vuelve a comprobar el código de esta conversación.|Проверь код этой беседы ещё раз.|请重新核对此对话的安全码。|この会話のコードをもう一度確認してください。
La clé de ton ami a changé. Écris un nouveau message.|Your friend's key has changed. Write a new message.|La clave de tu amigo ha cambiado. Escribe un mensaje nuevo.|Ключ друга изменился. Напиши новое сообщение.|你朋友的密钥已更改。请写一条新消息。|友だちの鍵が変わりました。新しいメッセージを書いてください。
La conversation a changé. Réessaie.|The conversation has changed. Try again.|La conversación ha cambiado. Inténtalo de nuevo.|Беседа изменилась. Повтори попытку.|对话已更改。请重试。|会話が変わりました。もう一度お試しください。
Clés indisponibles ou modifiées. Actualise Kumo.|Keys unavailable or changed. Refresh Kumo.|Claves no disponibles o modificadas. Actualiza Kumo.|Ключи недоступны или изменены. Обнови Kumo.|密钥不可用或已更改。请刷新 Kumo。|鍵が利用できないか変わっています。Kumo を再読み込みしてください。
Phrase secrète incorrecte ou coffre endommagé.|Wrong passphrase or damaged vault.|Frase secreta incorrecta o caja dañada.|Неверная фраза или повреждённое хранилище.|密语错误或保管库已损坏。|合言葉が違うか、保管庫が壊れています。
Mode sans chiffrement · Modifier|Unencrypted · Change|Sin cifrado · Cambiar|Без шифрования · Изменить|未加密 · 更改|暗号化なし・変更
Activer|Turn on|Activar|Включить|启用|有効にする
Déverrouiller|Unlock|Desbloquear|Открыть|解锁|ロックを解除
Vérifier|Check|Comprobar|Проверить|核对|確認
Détails|Details|Detalles|Подробнее|详情|詳細
Rouvre cette conversation.|Reopen this conversation.|Vuelve a abrir esta conversación.|Открой беседу заново.|请重新打开此对话。|この会話を開き直してください。
Conversation sans chiffrement|Unencrypted conversation|Conversación sin cifrado|Беседа без шифрования|未加密的对话|暗号化されていない会話
Vous aviez tous les deux accepté ce mode. Le serveur peut lire les nouveaux messages de ce fil.|You both agreed to this mode. The server can read new messages in this chat.|Los dos aceptasteis este modo. El servidor puede leer los mensajes nuevos de este chat.|Вы оба согласились на этот режим. Сервер может читать новые сообщения этой беседы.|你们双方都同意了此模式。服务器可以读取此对话的新消息。|お二人がこのモードに同意しています。サーバーは新しいメッセージを読めます。
Réactiver le chiffrement|Turn encryption back on|Volver a activar el cifrado|Снова включить шифрование|重新启用加密|暗号化を再び有効にする
Remplacer mes clés ?|Replace my keys?|¿Sustituir mis claves?|Заменить мои ключи?|要更换密钥吗？|鍵を交換しますか？
Remplacer mes clés|Replace my keys|Sustituir mis claves|Заменить мои ключи|更换我的密钥|鍵を交換する
Tes anciens messages privés seront illisibles|Your old direct messages will be unreadable|Tus mensajes privados antiguos serán ilegibles|Старые личные сообщения станут нечитаемыми|你将无法阅读旧私信|以前のダイレクトメッセージは読めなくなります
Cette action est définitive. Tes amis verront que ta clé de sécurité a changé.|This can't be undone. Your friends will see that your security key changed.|Esta acción es definitiva. Tus amigos verán que tu clave de seguridad ha cambiado.|Это нельзя отменить. Друзья увидят, что твой ключ безопасности изменился.|此操作无法撤销。你的朋友会看到你的安全密钥已更改。|この操作は取り消せません。友だちにはセキュリティキーの変更が表示されます。
Je comprends que je perdrai l’accès à mes anciens messages privés.|I understand I'll lose access to my old direct messages.|Entiendo que perderé el acceso a mis mensajes privados antiguos.|Я понимаю, что потеряю доступ к старым личным сообщениям.|我明白我将无法再访问旧私信。|以前のダイレクトメッセージにアクセスできなくなることを理解しました。
Nouvelles clés créées.|New keys created.|Claves nuevas creadas.|Новые ключи созданы.|已创建新密钥。|新しい鍵を作成しました。
Une dernière fois ta phrase secrète|Your passphrase, one last time|Tu frase secreta por última vez|Секретная фраза в последний раз|最后一次输入密语|合言葉の入力はこれが最後です
Tes messages privés s’ouvriront désormais avec ton mot de passe. Saisis ton ancienne phrase pour les conserver.|Your direct messages will now open with your password. Enter your old passphrase to keep them.|Tus mensajes privados se abrirán ahora con tu contraseña. Introduce tu frase anterior para conservarlos.|Теперь личные сообщения открываются паролем. Введи старую фразу, чтобы их сохранить.|今后你的私信将用密码打开。请输入旧密语以保留它们。|今後はパスワードで開けます。保存するには以前の合言葉を入力してください。
Ancienne phrase secrète|Old passphrase|Frase secreta anterior|Старая секретная фраза|旧密语|以前の合言葉
Phrase secrète perdue ?|Lost your passphrase?|¿Has perdido la frase secreta?|Потерял фразу?|忘记密语了？|合言葉を忘れましたか？
C’est fait. Tu n’auras plus besoin de cette phrase.|Done. You won't need this passphrase again.|Listo. Ya no necesitarás esa frase.|Готово. Эта фраза больше не понадобится.|完成。你不再需要这个密语了。|完了しました。この合言葉はもう必要ありません。
Conserver mes messages|Keep my messages|Conservar mis mensajes|Сохранить мои сообщения|保留我的消息|メッセージを残す
Activer mes messages privés|Turn on my direct messages|Activar mis mensajes privados|Включить личные сообщения|启用我的私信|ダイレクトメッセージを有効にする
Déverrouiller mes messages|Unlock my messages|Desbloquear mis mensajes|Открыть мои сообщения|解锁我的消息|メッセージのロックを解除
Ton mot de passe protège aussi tes messages privés. Kumo ne l’envoie jamais au serveur.|Your password also protects your direct messages. Kumo never sends it to the server.|Tu contraseña también protege tus mensajes privados. Kumo nunca la envía al servidor.|Пароль защищает и личные сообщения. Kumo никогда не отправляет его на сервер.|你的密码也保护你的私信。Kumo 绝不会将它发送到服务器。|パスワードはダイレクトメッセージも保護します。Kumo がサーバーに送ることはありません。
Impossible de les ouvrir ?|Can't open them?|¿No puedes abrirlos?|Не открываются?|无法打开？|開けませんか？
Messages privés déverrouillés.|Direct messages unlocked.|Mensajes privados desbloqueados.|Личные сообщения открыты.|私信已解锁。|ダイレクトメッセージのロックを解除しました。
Comparez ces huit groupes en personne ou pendant un appel. Ils doivent être identiques.|Compare these eight groups in person or on a call. They must be identical.|Comparad estos ocho grupos en persona o en una llamada. Deben ser idénticos.|Сравните эти восемь групп лично или по звонку. Они должны совпадать.|请当面或通话时核对这八组字符。它们必须完全相同。|直接会うか通話で、8つのグループを比べてください。すべて同じはずです。
Sa clé de sécurité a changé|Their security key has changed|Su clave de seguridad ha cambiado|Ключ безопасности изменился|对方的安全密钥已更改|相手のセキュリティキーが変わりました
À vérifier avec ton ami|Check with your friend|Compruébalo con tu amigo|Уточни у друга|请与你的朋友核实|友だちに確認してください
C’est normal après un mot de passe oublié. Sinon, quelqu’un pourrait se faire passer pour cette personne.|This is normal after a forgotten password. Otherwise, someone could be impersonating them.|Es normal tras olvidar la contraseña. Si no, alguien podría hacerse pasar por esa persona.|Это нормально, если пароль был забыт. Иначе кто-то может выдавать себя за этого человека.|忘记密码后出现此提示是正常的。否则，可能有人冒充对方。|パスワードを忘れた後なら正常です。そうでなければ、なりすましの可能性があります。
Comparer le code de sécurité|Compare the security code|Comparar el código de seguridad|Сравнить код безопасности|比对安全码|セキュリティコードを比べる
Vérifier le code de sécurité|Check the security code|Comprobar el código de seguridad|Проверить код безопасности|核对安全码|セキュリティコードを確認
C’est bien mon ami, continuer|It's really my friend, continue|Es mi amigo, continuar|Это точно мой друг, продолжить|确实是我的朋友，继续|友だち本人です。続ける
Conversation protégée|Protected conversation|Conversación protegida|Беседа защищена|对话受保护|保護された会話
En attente de ton ami|Waiting for your friend|Esperando a tu amigo|Ждём друга|等待你的朋友|友だちを待っています
Seuls ton ami et toi pouvez lire vos messages et vos images.|Only you and your friend can read your messages and images.|Solo tu amigo y tú podéis leer vuestros mensajes e imágenes.|Только ты и твой друг можете читать сообщения и видеть изображения.|只有你和你的朋友能看到消息和图片。|メッセージと画像を見られるのは、あなたと友だちだけです。
Protection active|Protection on|Protección activa|Защита включена|保护已启用|保護されています
Tes messages privés sont chiffrés automatiquement avec une clé liée à ton mot de passe.|Your direct messages are encrypted automatically with a key tied to your password.|Tus mensajes privados se cifran automáticamente con una clave ligada a tu contraseña.|Личные сообщения шифруются автоматически ключом, связанным с паролем.|你的私信会自动加密，密钥与你的密码绑定。|ダイレクトメッセージは、パスワードに結びついた鍵で自動的に暗号化されます。
Le serveur voit avec qui et quand tu écris, pas le contenu. Les groupes et salons restent lisibles par le serveur.|The server sees who you write to and when, not the content. Groups and channels remain readable by the server.|El servidor ve con quién y cuándo escribes, no el contenido. Los grupos y canales siguen siendo legibles por el servidor.|Сервер видит, кому и когда ты пишешь, но не содержание. Группы и каналы сервер читать может.|服务器能看到你与谁、何时通信，但看不到内容。群组和频道仍可被服务器读取。|サーバーに見えるのは相手と日時だけで、内容は見えません。グループとチャンネルはサーバーから読めます。
Si tu oublies ton mot de passe, seule une clé de secours récente permet de retrouver ces messages.|If you forget your password, only a recent recovery key can bring these messages back.|Si olvidas tu contraseña, solo una clave de recuperación reciente permite recuperar estos mensajes.|Если забудешь пароль, вернуть эти сообщения поможет только недавний ключ восстановления.|如果忘记密码，只有最近创建的恢复密钥才能找回这些消息。|パスワードを忘れた場合、最近作成した復旧キーでのみメッセージを取り戻せます。
Créer une clé de secours|Create a recovery key|Crear una clave de recuperación|Создать ключ восстановления|创建恢复密钥|復旧キーを作成
Renouveler une clé de secours|Renew the recovery key|Renovar la clave de recuperación|Обновить ключ восстановления|更新恢复密钥|復旧キーを更新
Verrouiller les messages privés|Lock direct messages|Bloquear los mensajes privados|Закрыть личные сообщения|锁定私信|ダイレクトメッセージをロック
Mon empreinte personnelle|My personal fingerprint|Mi huella personal|Мой личный отпечаток|我的个人指纹|自分のフィンガープリント
Ce changement ferme toutes tes sessions.|This signs you out everywhere.|Este cambio cierra todas tus sesiones.|Это завершит все твои сеансы.|此更改会关闭你的所有会话。|この変更ですべてのセッションが終了します。
Kumo créera de nouvelles clés. Pour les conserver, annule et utilise ta clé de secours.|Kumo will create new keys. To keep your messages, cancel and use your recovery key.|Kumo creará claves nuevas. Para conservar tus mensajes, cancela y usa tu clave de recuperación.|Kumo создаст новые ключи. Чтобы сохранить сообщения, отмени и используй ключ восстановления.|Kumo 将创建新密钥。若要保留消息，请取消并使用恢复密钥。|Kumo は新しい鍵を作成します。メッセージを残すには、キャンセルして復旧キーを使ってください。
Vérifie ton adresse|Verify your address|Verifica tu dirección|Подтверди адрес|验证你的邮箱|アドレスを確認
Si cette adresse est vérifiée, tu recevras un code valable 10 minutes.|If this address is verified, you'll receive a code valid for 10 minutes.|Si esta dirección está verificada, recibirás un código válido durante 10 minutos.|Если адрес подтверждён, ты получишь код на 10 минут.|如果此邮箱已验证，你会收到 10 分钟内有效的验证码。|確認済みのアドレスなら、10分間有効なコードが届きます。
Un code à six chiffres a été envoyé. Il expire dans 10 minutes.|A six-digit code was sent. It expires in 10 minutes.|Se ha enviado un código de seis cifras. Caduca en 10 minutos.|Отправлен шестизначный код. Он действует 10 минут.|已发送六位验证码，10 分钟后过期。|6桁のコードを送信しました。10分で期限切れになります。
Code de vérification|Verification code|Código de verificación|Код подтверждения|验证码|確認コード
Renvoyer le code|Resend code|Reenviar el código|Отправить код ещё раз|重新发送验证码|コードを再送
Nouvelle demande effectuée|New request sent|Nueva solicitud enviada|Новый запрос отправлен|已重新请求|再度リクエストしました
Confirmation|Confirm|Confirmación|Подтверждение|确认|確認
Confirmer|Confirm|Confirmar|Подтвердить|确认|確認する
Réinitialiser|Reset|Restablecer|Сбросить|重置|リセット
Compte récupéré|Account recovered|Cuenta recuperada|Аккаунт восстановлен|账号已恢复|アカウントを復旧しました
Connecte-toi avec ton nouveau mot de passe.|Sign in with your new password.|Inicia sesión con tu nueva contraseña.|Войди с новым паролем.|请用新密码登录。|新しいパスワードでログインしてください。
Tes messages privés sont restaurés. Ils s’ouvriront à la connexion.|Your direct messages are restored. They'll open when you sign in.|Tus mensajes privados se han restaurado. Se abrirán al iniciar sesión.|Личные сообщения восстановлены. Они откроются после входа.|你的私信已恢复，登录后即可打开。|ダイレクトメッセージを復元しました。ログインすると開きます。
De nouvelles clés protégeront tes prochains messages privés.|New keys will protect your next direct messages.|Unas claves nuevas protegerán tus próximos mensajes privados.|Новые ключи защитят следующие личные сообщения.|新密钥将保护你之后的私信。|今後のダイレクトメッセージは新しい鍵で保護されます。
Ta clé de secours précédente est désactivée. Pense à en créer une nouvelle.|Your previous recovery key no longer works. Remember to create a new one.|Tu clave de recuperación anterior ya no funciona. Recuerda crear otra.|Прежний ключ восстановления отключён. Не забудь создать новый.|之前的恢复密钥已失效。请记得创建新的。|以前の復旧キーは無効になりました。新しいキーを作成してください。
Utiliser une clé de secours|Use a recovery key|Usar una clave de recuperación|Использовать ключ восстановления|使用恢复密钥|復旧キーを使う
Utilise la clé créée dans les paramètres de ton compte.|Use the key created in your account settings.|Usa la clave creada en los ajustes de tu cuenta.|Используй ключ, созданный в настройках аккаунта.|请使用在账号设置中创建的密钥。|アカウント設定で作成したキーを使ってください。
Ce serveur n’envoie pas encore d’e-mails. Utilise la clé de secours reçue à l’inscription ou créée dans tes paramètres. Sans clé, vérifie si une autre session est encore ouverte.|This server doesn't send email yet. Use the recovery key from sign-up or your settings. Without a key, check whether another session is still open.|Este servidor aún no envía correos. Usa la clave de recuperación del registro o de tus ajustes. Sin clave, comprueba si hay otra sesión abierta.|Сервер пока не отправляет почту. Используй ключ восстановления из регистрации или настроек. Без ключа проверь, не открыт ли другой сеанс.|此服务器尚不能发送邮件。请使用注册时或设置中创建的恢复密钥。若没有密钥，请检查是否还有其他会话处于打开状态。|このサーバーはまだメールを送信できません。登録時または設定で作成した復旧キーを使ってください。キーがない場合は、他のセッションが開いていないか確認してください。
Clé à usage unique|One-time key|Clave de un solo uso|Одноразовый ключ|一次性密钥|1回限りのキー
8 groupes de 4 caractères|8 groups of 4 characters|8 grupos de 4 caracteres|8 групп по 4 символа|8 组，每组 4 个字符|4文字ずつ8グループ
Recevoir un code par e-mail|Get a code by email|Recibir un código por correo|Получить код по почте|通过邮件接收验证码|メールでコードを受け取る
Clé de secours sans messages|Recovery key without messages|Clave de recuperación sin mensajes|Ключ восстановления без сообщений|不含消息的恢复密钥|メッセージを含まない復旧キー
Entre l’adresse vérifiée de ton compte pour y recevoir un code.|Enter your account's verified address to receive a code.|Introduce la dirección verificada de tu cuenta para recibir un código.|Введи подтверждённый адрес аккаунта, чтобы получить код.|请输入账号已验证的邮箱以接收验证码。|コードを受け取るため、確認済みのアドレスを入力してください。
Envoyer un code|Send a code|Enviar un código|Отправить код|发送验证码|コードを送信
Adresse e-mail obligatoire|Email address required|Correo obligatorio|Нужен адрес почты|必须填写邮箱|メールアドレスは必須です
Confirme ton mot de passe pour recevoir un code à cette adresse.|Confirm your password to receive a code at this address.|Confirma tu contraseña para recibir un código en esta dirección.|Подтверди пароль, чтобы получить код на этот адрес.|请确认密码，以便在此邮箱接收验证码。|このアドレスでコードを受け取るには、パスワードを確認してください。
Cette adresse servira à te connecter. La vérification nécessite un serveur d’envoi configuré.|You'll use this address to sign in. Verification needs a configured mail server.|Usarás esta dirección para iniciar sesión. La verificación necesita un servidor de correo configurado.|Этот адрес нужен для входа. Для подтверждения требуется почтовый сервер.|此邮箱将用于登录。验证需要已配置的邮件服务器。|このアドレスでログインします。確認にはメールサーバーの設定が必要です。
Clé de secours|Recovery key|Clave de recuperación|Ключ восстановления|恢复密钥|復旧キー
Cette clé à usage unique remplace un mot de passe oublié et restaure tes messages privés. Une nouvelle clé invalide la précédente.|This one-time key replaces a forgotten password and restores your direct messages. A new key cancels the previous one.|Esta clave de un solo uso sustituye una contraseña olvidada y restaura tus mensajes privados. Una clave nueva anula la anterior.|Этот одноразовый ключ заменяет забытый пароль и восстанавливает личные сообщения. Новый ключ отменяет прежний.|此一次性密钥可在忘记密码时使用，并恢复你的私信。新密钥会使旧密钥失效。|この1回限りのキーは、忘れたパスワードの代わりになり、ダイレクトメッセージも復元します。新しいキーを作ると以前のものは無効になります。
Garde cette clé en lieu sûr|Keep this key somewhere safe|Guarda esta clave en un lugar seguro|Храни этот ключ в надёжном месте|请妥善保管此密钥|このキーを安全な場所に保管してください
Elle ne sera affichée qu’une fois. Conserve-la dans ton gestionnaire de mots de passe et ne la partage jamais.|It's shown only once. Save it in your password manager and never share it.|Solo se muestra una vez. Guárdala en tu gestor de contraseñas y no la compartas nunca.|Он показывается только один раз. Сохрани его в менеджере паролей и никому не давай.|它只显示一次。请保存在密码管理器中，切勿分享。|表示されるのは一度だけです。パスワード管理アプリに保存し、誰にも教えないでください。
Tes messages privés utilisent encore une phrase secrète. Cette clé ne les restaure pas : crée-la de nouveau après les avoir déverrouillés.|Your direct messages still use a passphrase. This key won't restore them: create it again after unlocking them.|Tus mensajes privados aún usan una frase secreta. Esta clave no los restaura: créala de nuevo tras desbloquearlos.|Личные сообщения всё ещё защищены фразой. Этот ключ их не восстановит: создай его снова после разблокировки.|你的私信仍使用密语。此密钥无法恢复它们：请在解锁后重新创建。|ダイレクトメッセージはまだ合言葉を使っています。このキーでは復元できません。ロック解除後に作り直してください。
Copier la clé|Copy key|Copiar la clave|Скопировать ключ|复制密钥|キーをコピー
Clé copiée|Key copied|Clave copiada|Ключ скопирован|密钥已复制|キーをコピーしました
J’ai sauvegardé ma clé|I've saved my key|He guardado mi clave|Ключ сохранён|我已保存密钥|キーを保存しました
Sélectionne la clé pour la copier manuellement.|Select the key to copy it manually.|Selecciona la clave para copiarla a mano.|Выдели ключ, чтобы скопировать вручную.|请选中密钥手动复制。|キーを選択して手動でコピーしてください。
Créer la clé|Create key|Crear la clave|Создать ключ|创建密钥|キーを作成
Serveur d’envoi|Mail server|Servidor de correo|Почтовый сервер|邮件服务器|メールサーバー
L’envoi est configuré par les variables d’environnement de Kumo.|Sending is configured by Kumo's environment variables.|El envío se configura con las variables de entorno de Kumo.|Отправка настроена через переменные окружения Kumo.|发送由 Kumo 的环境变量配置。|送信は Kumo の環境変数で設定されています。
Désactiver les e-mails ?|Turn off email?|¿Desactivar los correos?|Отключить почту?|要停用邮件吗？|メールを無効にしますか？
Désactiver|Turn off|Desactivar|Отключить|停用|無効にする
Cela supprime la configuration SMTP de cet ordinateur. Les codes par e-mail seront indisponibles pour tous les comptes.|This removes the SMTP settings from this computer. Email codes will be unavailable for every account.|Esto elimina la configuración SMTP de este ordenador. Los códigos por correo dejarán de estar disponibles para todas las cuentas.|Настройки SMTP будут удалены с этого компьютера. Коды по почте станут недоступны всем.|这会删除此电脑上的 SMTP 设置。所有账号都将无法使用邮件验证码。|この PC の SMTP 設定を削除します。すべてのアカウントでメールのコードが使えなくなります。
Cette boîte enverra les codes de tous les utilisateurs de ton serveur Kumo.|This mailbox will send codes for everyone on your Kumo server.|Este buzón enviará los códigos de todos los usuarios de tu servidor Kumo.|С этого ящика будут отправляться коды всем пользователям твоего сервера Kumo.|此邮箱将为你的 Kumo 服务器的所有用户发送验证码。|このメールボックスから、Kumo サーバーの全員にコードを送信します。
Serveur SMTP|SMTP server|Servidor SMTP|SMTP-сервер|SMTP 服务器|SMTP サーバー
Port|Port|Puerto|Порт|端口|ポート
Adresse d’envoi|Sender address|Dirección de envío|Адрес отправителя|发件地址|送信元アドレス
Identifiant SMTP|SMTP username|Usuario SMTP|Имя пользователя SMTP|SMTP 用户名|SMTP ユーザー名
Par défaut, l’adresse d’envoi|Sender address by default|Por defecto, la dirección de envío|По умолчанию адрес отправителя|默认为发件地址|既定は送信元アドレス
Mot de passe d’application|App password|Contraseña de aplicación|Пароль приложения|应用专用密码|アプリパスワード
mot de passe d’application|app password|contraseña de aplicación|пароль приложения|应用专用密码|アプリパスワード
Pour Gmail, utilise un|For Gmail, use an|Para Gmail, usa una|Для Gmail используй|对于 Gmail，请使用|Gmail の場合に使うもの:
Le trousseau du système protège le mot de passe enregistré.|The system keychain protects the saved password.|El llavero del sistema protege la contraseña guardada.|Сохранённый пароль защищён системным хранилищем.|系统钥匙串会保护已保存的密码。|保存したパスワードはシステムのキーチェーンで保護されます。
Trousseau sécurisé indisponible. Ce réglage sera perdu à la fermeture de Kumo.|Secure keychain unavailable. This setting will be lost when Kumo closes.|Llavero seguro no disponible. Este ajuste se perderá al cerrar Kumo.|Защищённое хранилище недоступно. Настройка пропадёт при закрытии Kumo.|安全钥匙串不可用。关闭 Kumo 后此设置将丢失。|安全なキーチェーンを利用できません。Kumo を閉じるとこの設定は失われます。
Désactiver l’envoi|Turn off sending|Desactivar el envío|Отключить отправку|停用发送|送信を無効にする
Tester et activer|Test and turn on|Probar y activar|Проверить и включить|测试并启用|テストして有効にする
E-mail et sécurité|Email and security|Correo y seguridad|Почта и безопасность|邮箱与安全|メールとセキュリティ
Adresse non renseignée|No address set|Sin dirección|Адрес не указан|未填写邮箱|アドレス未設定
Adresse vérifiée|Verified address|Dirección verificada|Адрес подтверждён|邮箱已验证|確認済みのアドレス
Adresse non vérifiée|Unverified address|Dirección sin verificar|Адрес не подтверждён|邮箱未验证|未確認のアドレス
Connexion par pseudo|Sign-in by username|Inicio de sesión con el alias|Вход по имени|使用用户名登录|ユーザー名でログイン
Les codes par e-mail sont disponibles pour les adresses vérifiées.|Email codes are available for verified addresses.|Los códigos por correo están disponibles para las direcciones verificadas.|Коды по почте доступны для подтверждённых адресов.|已验证的邮箱可使用邮件验证码。|確認済みのアドレスではメールのコードを利用できます。
Envoi d’e-mails désactivé. Crée une clé de secours pour pouvoir récupérer ton compte.|Email is off. Create a recovery key so you can recover your account.|El correo está desactivado. Crea una clave de recuperación para poder recuperar tu cuenta.|Почта отключена. Создай ключ восстановления, чтобы вернуть доступ к аккаунту.|邮件发送已停用。请创建恢复密钥以便找回账号。|メール送信は無効です。アカウントを復旧できるよう、復旧キーを作成してください。
Ajouter une adresse|Add an address|Añadir una dirección|Добавить адрес|添加邮箱|アドレスを追加
Vérifier ou modifier l’adresse|Verify or change the address|Verificar o cambiar la dirección|Подтвердить или изменить адрес|验证或更改邮箱|アドレスを確認または変更
Modifier l’adresse|Change address|Cambiar la dirección|Изменить адрес|更改邮箱|アドレスを変更
Gérer le serveur d’envoi|Manage the mail server|Gestionar el servidor de correo|Управление почтовым сервером|管理邮件服务器|メールサーバーを管理
Configurer l’envoi d’e-mails|Set up email|Configurar el correo|Настроить почту|配置邮件发送|メール送信を設定
Retour au profil|Back to profile|Volver al perfil|Вернуться к профилю|返回个人资料|プロフィールに戻る
Les autres sessions se fermeront. Tes messages privés restent lisibles. Crée ensuite une nouvelle clé de secours.|Your other sessions will close. Your direct messages stay readable. Create a new recovery key afterwards.|Se cerrarán las demás sesiones. Tus mensajes privados seguirán legibles. Después, crea una nueva clave de recuperación.|Другие сеансы закроются. Личные сообщения останутся доступны. Затем создай новый ключ восстановления.|其他会话将关闭。你的私信仍可阅读。之后请创建新的恢复密钥。|他のセッションは終了します。ダイレクトメッセージは引き続き読めます。その後、新しい復旧キーを作成してください。
Choisis un nouveau mot de passe et confirme-le à l’identique.|Choose a new password and confirm it exactly.|Elige una nueva contraseña y repítela igual.|Придумай новый пароль и повтори его без ошибок.|请设置新密码并准确地再次输入。|新しいパスワードを決めて、同じものを確認欄に入力してください。
Ton mot de passe protège ton compte et tes messages privés. Il ne quitte jamais cet appareil.|Your password protects your account and direct messages. It never leaves this device.|Tu contraseña protege tu cuenta y tus mensajes privados. Nunca sale de este dispositivo.|Пароль защищает аккаунт и личные сообщения. Он не покидает это устройство.|你的密码保护你的账号和私信。它绝不会离开此设备。|パスワードはアカウントとダイレクトメッセージを保護します。この端末の外に出ることはありません。
E-mail et clé de secours|Email and recovery key|Correo y clave de recuperación|Почта и ключ восстановления|邮箱和恢复密钥|メールと復旧キー
Ferme les autres sessions et invalide la clé de secours|Closes other sessions and cancels the recovery key|Cierra las demás sesiones y anula la clave de recuperación|Закрывает другие сеансы и отменяет ключ восстановления|关闭其他会话并使恢复密钥失效|他のセッションを終了し、復旧キーを無効にします
Conserver uniquement cette connexion|Keep only this sign-in|Conservar solo esta conexión|Оставить только этот вход|仅保留此登录|このログインだけを残す
Fermer les autres sessions ?|Sign out of other sessions?|¿Cerrar las demás sesiones?|Закрыть другие сеансы?|要关闭其他会话吗？|他のセッションを終了しますか？
Fermer les sessions|Sign out|Cerrar las sesiones|Закрыть сеансы|关闭会话|セッションを終了
Sessions fermées|Sessions closed|Sesiones cerradas|Сеансы закрыты|会话已关闭|セッションを終了しました
Les autres fenêtres et appareils connectés à ton compte seront déconnectés.|Other windows and devices signed in to your account will be signed out.|Se desconectarán las demás ventanas y dispositivos de tu cuenta.|Другие окна и устройства будут отключены от аккаунта.|登录你账号的其他窗口和设备将被登出。|アカウントにログイン中の他のウィンドウと端末はログアウトされます。
Activer avec mon mot de passe|Turn on with my password|Activar con mi contraseña|Включить с моим паролем|用我的密码启用|パスワードで有効にする
Actif · rien à gérer|On · nothing to manage|Activo · nada que gestionar|Включено · настраивать нечего|已启用 · 无需管理|有効・設定は不要です
Clé de secours créée|Recovery key created|Clave de recuperación creada|Ключ восстановления создан|恢复密钥已创建|復旧キー作成済み
Serveur Kumo|Kumo server|Servidor Kumo|Сервер Kumo|Kumo 服务器|Kumo サーバー
Indique l’adresse du serveur que tu partages avec tes amis.|Enter the address of the server you share with your friends.|Indica la dirección del servidor que compartes con tus amigos.|Укажи адрес сервера, которым пользуешься с друзьями.|请输入你与朋友共用的服务器地址。|友だちと使うサーバーのアドレスを入力してください。
Adresse|Address|Dirección|Адрес|地址|アドレス
Changer de serveur|Change server|Cambiar de servidor|Сменить сервер|更换服务器|サーバーを変更
Choisir le serveur|Choose server|Elegir el servidor|Выбрать сервер|选择服务器|サーバーを選択
Aucun serveur choisi|No server chosen|Ningún servidor elegido|Сервер не выбран|未选择服务器|サーバー未選択
Serveur injoignable|Server unreachable|Servidor inaccesible|Сервер недоступен|无法访问服务器|サーバーに接続できません
Code du propriétaire|Owner code|Código de propietario|Код владельца|所有者代码|所有者コード
Affiché par le serveur|Shown by the server|Mostrado por el servidor|Показан сервером|由服务器显示|サーバーに表示されます
Compte local à ce navigateur|Account stored in this browser|Cuenta local de este navegador|Аккаунт только в этом браузере|仅限此浏览器的账号|このブラウザーだけのアカウント
Mise à jour requise|Update required|Actualización necesaria|Требуется обновление|需要更新|アップデートが必要です
Installer et redémarrer|Install and restart|Instalar y reiniciar|Установить и перезапустить|安装并重启|インストールして再起動
Actualiser Kumo|Refresh Kumo|Actualizar Kumo|Обновить Kumo|刷新 Kumo|Kumo を再読み込み
Installation…|Installing…|Instalando…|Установка…|正在安装…|インストール中…
Publication introuvable. Vérifie la connexion et réessaie.|Release not found. Check your connection and try again.|No se encuentra la versión. Revisa la conexión e inténtalo de nuevo.|Выпуск не найден. Проверь соединение и повтори.|找不到更新包。请检查网络后重试。|更新が見つかりません。接続を確認してお試しください。
Publication indisponible.|Release unavailable.|Versión no disponible.|Выпуск недоступен.|更新不可用。|更新を利用できません。
La signature de la mise à jour est invalide.|The update signature is invalid.|La firma de la actualización no es válida.|Подпись обновления недействительна.|更新签名无效。|アップデートの署名が無効です。
Version installée|Installed version|Versión instalada|Установленная версия|已安装版本|インストール済みのバージョン
Aucune publication sur ce serveur pour le moment.|No release on this server yet.|Aún no hay ninguna versión en este servidor.|На этом сервере пока нет выпусков.|此服务器暂无更新包。|このサーバーにはまだ更新がありません。
Canal de mises à jour signées|Signed update channel|Canal de actualizaciones firmadas|Канал подписанных обновлений|签名更新通道|署名付きアップデート
Version du site|Website version|Versión del sitio|Версия сайта|网站版本|サイトのバージョン
Dès qu’une version plus récente est détectée, installe-la pour continuer à utiliser Kumo.|When a newer version is found, install it to keep using Kumo.|Cuando se detecte una versión más reciente, instálala para seguir usando Kumo.|Когда появится новая версия, установи её, чтобы продолжить пользоваться Kumo.|检测到新版本后，请安装以继续使用 Kumo。|新しいバージョンが見つかったら、インストールして Kumo を使い続けてください。
Ouvre la version installée ou le serveur Kumo pour vérifier les mises à jour.|Open the installed app or the Kumo server to check for updates.|Abre la aplicación instalada o el servidor Kumo para buscar actualizaciones.|Открой приложение или сервер Kumo, чтобы проверить обновления.|请打开已安装的应用或 Kumo 服务器检查更新。|更新を確認するには、インストール版か Kumo サーバーを開いてください。
Mon micro|My microphone|Mi micrófono|Мой микрофон|我的麦克风|マイク設定
Qualité du son|Sound quality|Calidad del sonido|Качество звука|音质|音質
Voix|Voice|Voz|Голос|语音|音声
Musique|Music|Música|Музыка|音乐|音楽
Claire et stable, économe en réseau.|Clear and steady, light on data.|Clara y estable, consume pocos datos.|Чётко и стабильно, мало трафика.|清晰稳定，节省流量。|クリアで安定、通信量も控えめ。
Stéréo jusqu’à 128 kb/s, sans filtre de voix. Utilise un casque.|Stereo up to 128 kb/s, no voice filter. Use headphones.|Estéreo hasta 128 kb/s, sin filtro de voz. Usa auriculares.|Стерео до 128 кбит/с, без голосовых фильтров. Надень наушники.|立体声，最高 128 kb/s，无语音滤波。请使用耳机。|最大128 kb/s のステレオ、音声フィルターなし。ヘッドホンを使ってください。
Micro|Microphone|Micrófono|Микрофон|麦克风|マイク
Sortie audio|Audio output|Salida de audio|Вывод звука|音频输出|音声出力
Par défaut|Default|Predeterminado|По умолчанию|默认|既定
Appareil sans nom|Unnamed device|Dispositivo sin nombre|Устройство без имени|未命名设备|名前のないデバイス
Tester le micro|Test microphone|Probar el micrófono|Проверить микрофон|测试麦克风|マイクをテスト
Arrêter le test|Stop test|Detener la prueba|Остановить проверку|停止测试|テストを停止
Niveau du micro|Microphone level|Nivel del micrófono|Уровень микрофона|麦克风音量|マイクのレベル
Parle quelques secondes…|Speak for a few seconds…|Habla unos segundos…|Поговори несколько секунд…|请说几秒钟…|数秒間話してください…
Aucun son reçu. Vérifie le micro choisi.|No sound received. Check the chosen microphone.|No se recibe sonido. Comprueba el micrófono elegido.|Звука нет. Проверь выбранный микрофон.|没有收到声音。请检查所选麦克风。|音が届いていません。選んだマイクを確認してください。
Voici ce que tes amis entendent.|This is what your friends hear.|Esto es lo que oyen tus amigos.|Вот что слышат твои друзья.|这就是你的朋友听到的声音。|友だちにはこのように聞こえます。
Micro indisponible. Autorise son accès puis réessaie.|Microphone unavailable. Allow access and try again.|Micrófono no disponible. Permite el acceso e inténtalo de nuevo.|Микрофон недоступен. Разреши доступ и повтори.|麦克风不可用。请允许访问后重试。|マイクを利用できません。アクセスを許可してお試しください。
Micro indisponible. Autorise son accès pour rejoindre le vocal.|Microphone unavailable. Allow access to join the voice chat.|Micrófono no disponible. Permite el acceso para unirte al canal de voz.|Микрофон недоступен. Разреши доступ, чтобы войти в голосовой канал.|麦克风不可用。请允许访问以加入语音。|マイクを利用できません。ボイスに参加するにはアクセスを許可してください。
Ce micro est indisponible. Le précédent reste utilisé.|This microphone is unavailable. The previous one stays in use.|Este micrófono no está disponible. Se sigue usando el anterior.|Этот микрофон недоступен. Используется прежний.|此麦克风不可用。将继续使用之前的麦克风。|このマイクは利用できません。以前のマイクを引き続き使います。
Mesure en cours|Measuring|Midiendo|Измерение|正在测量|測定中
Bonne liaison|Good connection|Buena conexión|Хорошая связь|连接良好|接続良好
Liaison moyenne|Fair connection|Conexión regular|Средняя связь|连接一般|接続は普通
Liaison faible|Weak connection|Conexión débil|Слабая связь|连接较差|接続が不安定
Pendant un appel|During a call|Durante una llamada|Во время звонка|通话期间|通話中
Sons d’appel|Call sounds|Sonidos de llamada|Звуки звонка|通话音效|通話の効果音
Micro, sourdine, arrivées et départs.|Mic, deafen, joins and leaves.|Micrófono, sordina, entradas y salidas.|Микрофон, звук, входы и выходы.|麦克风、静音、加入和离开。|マイク、消音、参加と退出。
Effets visuels|Visual effects|Efectos visuales|Визуальные эффекты|视觉效果|視覚効果
Une onde brève sur les boutons et une bannière d’arrivée.|A brief ripple on the buttons and a join banner.|Una breve onda en los botones y un aviso de llegada.|Короткая волна на кнопках и плашка при входе.|按钮上的短暂波纹和加入提示。|ボタンの短い波紋と参加バナー。
Le réglage s’applique aussi à l’appel en cours.|Also applies to the current call.|También se aplica a la llamada en curso.|Действует и на текущий звонок.|也适用于当前通话。|現在の通話にも反映されます。
Le traitement audio dépend des fonctions prises en charge par ton appareil.|Audio processing depends on what your device supports.|El tratamiento del audio depende de lo que admita tu dispositivo.|Обработка звука зависит от возможностей устройства.|音频处理取决于你的设备支持的功能。|音声処理は端末の対応機能によって異なります。
Tu as rejoint le vocal|You joined the voice chat|Te has unido al canal de voz|Ты в голосовом канале|你已加入语音|ボイスに参加しました
Tu as quitté le vocal|You left the voice chat|Has salido del canal de voz|Ты вышел из голосового канала|你已离开语音|ボイスから退出しました
a rejoint le vocal|joined the voice chat|se ha unido al canal de voz|теперь в голосовом канале|加入了语音|さんがボイスに参加しました
a quitté le vocal|left the voice chat|ha salido del canal de voz|больше не в голосовом канале|离开了语音|さんがボイスから退出しました
Un membre|A member|Un miembro|Участник|一位成员|メンバー
Sourdine imposée|Deafened by the server|Ensordecido por el servidor|Звук отключён сервером|被服务器静音|サーバーによる消音
Micro bloqué|Mic blocked|Micrófono bloqueado|Микрофон заблокирован|麦克风被禁用|マイクがブロックされています
Son coupé|Deafened|Sonido desactivado|Звук выключен|已关闭声音|消音中
Micro coupé|Mic muted|Micrófono silenciado|Микрофон выключен|麦克风已静音|マイクはミュート中
Micro actif|Mic on|Micrófono activo|Микрофон включён|麦克风已开启|マイクはオン
Micro activé pour le prochain appel|Mic on for the next call|Micrófono activado para la próxima llamada|Микрофон включён для следующего звонка|下次通话将开启麦克风|次の通話でマイクがオンになります
Son et micro coupés|Sound and mic off|Sonido y micrófono desactivados|Звук и микрофон выключены|声音和麦克风已关闭|音とマイクをオフにしました
Son activé|Sound on|Sonido activado|Звук включён|声音已开启|音をオンにしました
Réglages vocaux|Voice settings|Ajustes de voz|Настройки голоса|语音设置|音声設定
Oui|Yes|Sí|Да|是|はい
Non|No|No|Нет|否|いいえ
Pour tout le serveur|For the whole server|Para todo el servidor|Для всего сервера|对整个服务器|サーバー全体
Bloquer le micro|Block mic|Bloquear el micrófono|Заблокировать микрофон|禁用麦克风|マイクをブロック
Empêche de parler et de diffuser des sons.|Prevents speaking and playing sounds.|Impide hablar y reproducir sonidos.|Запрещает говорить и включать звуки.|禁止说话和播放音效。|発言とサウンドの再生を禁止します。
Mettre en sourdine|Deafen|Ensordecer|Отключить звук|关闭收听|消音する
Coupe aussi la réception du son.|Also cuts incoming sound.|También corta el sonido entrante.|Отключает и входящий звук.|同时切断收听。|受信音声も止めます。
Les restrictions restent actives après une reconnexion. Une fois le blocage levé, le membre doit réactiver son micro.|Restrictions remain after reconnecting. Once lifted, the member must turn their mic back on.|Las restricciones siguen tras reconectarse. Al levantarlas, el miembro debe reactivar su micrófono.|Ограничения сохраняются после переподключения. После снятия участник сам включает микрофон.|重新连接后限制仍然有效。解除后，成员需自行重新开启麦克风。|制限は再接続後も続きます。解除後は、メンバーが自分でマイクをオンにします。
Retour aux membres|Back to members|Volver a los miembros|К участникам|返回成员列表|メンバーに戻る
Volume pour moi|Volume for me|Volumen para mí|Громкость для меня|我听到的音量|自分に聞こえる音量
Volume de ce membre pour moi|This member's volume for me|Volumen de este miembro para mí|Громкость этого участника для меня|我听到的该成员音量|このメンバーの音量
À 0 %, tu n’entends plus sa voix ni ses sons. Au-delà de 100 %, sa voix est amplifiée. Ce réglage reste sur cet appareil.|At 0%, you no longer hear their voice or sounds. Above 100%, their voice is amplified. This stays on this device.|Al 0 %, dejas de oír su voz y sus sonidos. Por encima del 100 %, su voz se amplifica. Este ajuste se queda en este dispositivo.|При 0 % голос и звуки не слышны. Выше 100 % голос усиливается. Настройка остаётся на этом устройстве.|0% 时听不到对方的声音和音效。超过 100% 会放大对方的声音。此设置仅保存在本设备。|0% で相手の声と効果音が聞こえなくなります。100% を超えると声が増幅されます。この設定はこの端末だけに残ります。
Sourdine imposée par le serveur.|You're deafened by the server.|El servidor te ha ensordecido.|Сервер отключил тебе звук.|服务器已关闭你的收听。|サーバーによって消音されています。
Micro bloqué par le serveur.|Your mic is blocked by the server.|El servidor ha bloqueado tu micrófono.|Сервер заблокировал твой микрофон.|服务器已禁用你的麦克风。|サーバーによってマイクがブロックされています。
Restriction levée. Tu peux réactiver ton micro.|Restriction lifted. You can turn your mic back on.|Restricción levantada. Puedes reactivar tu micrófono.|Ограничение снято. Можешь включить микрофон.|限制已解除。你可以重新开启麦克风。|制限が解除されました。マイクをオンにできます。
Active le son avec le bouton casque.|Turn sound on with the headphones button.|Activa el sonido con el botón de los auriculares.|Включи звук кнопкой с наушниками.|请用耳机按钮开启声音。|ヘッドホンのボタンで音をオンにしてください。
Partager mon écran|Share my screen|Compartir mi pantalla|Показать мой экран|共享我的屏幕|画面を共有
Arrêter le partage|Stop sharing|Dejar de compartir|Остановить показ|停止共享|共有を停止
Voir les streams|Watch streams|Ver las transmisiones|Смотреть трансляции|观看直播|配信を見る
Partages d’écran du salon|Screens shared in this channel|Pantallas compartidas del canal|Показ экранов в канале|频道中的屏幕共享|チャンネルの画面共有
Écran à regarder|Screen to watch|Pantalla para ver|Какой экран смотреть|要观看的屏幕|見る画面
Plein écran|Full screen|Pantalla completa|Во весь экран|全屏|全画面
Choisir une source|Choose a source|Elegir una fuente|Выбрать источник|选择来源|ソースを選択
Partage indisponible pour un membre du salon.|Sharing isn't available for one member.|La pantalla no está disponible para un miembro del canal.|Одному из участников показ недоступен.|频道中有一位成员无法观看共享。|一部のメンバーは共有を見られません。
Le partage d’écran est indisponible sur cet appareil.|Screen sharing isn't available on this device.|No se puede compartir pantalla en este dispositivo.|На этом устройстве нельзя показать экран.|此设备不支持屏幕共享。|この端末では画面共有を利用できません。
Impossible de partager cet écran.|Couldn't share this screen.|No se pudo compartir esta pantalla.|Не удалось показать этот экран.|无法共享此屏幕。|この画面を共有できません。
Les participants actuels du vocal et ceux qui le rejoindront verront la fenêtre ou l’écran choisi. Le son du système reste privé. Ferme les contenus sensibles avant de continuer.|Current and future participants will see the window or screen you choose. System sound stays private. Close anything sensitive first.|Los participantes actuales y futuros verán la ventana o pantalla elegida. El sonido del sistema sigue siendo privado. Cierra antes el contenido delicado.|Нынешние и будущие участники увидят выбранное окно или экран. Звук системы не передаётся. Сначала закрой личное.|当前和之后加入的成员都会看到你选择的窗口或屏幕。系统声音不会被共享。继续前请关闭敏感内容。|現在と今後の参加者に、選んだウィンドウや画面が見えます。システム音は共有されません。続ける前に見られたくない内容を閉じてください。
Enveloppe chiffrée invalide.|Invalid encrypted message.|Mensaje cifrado no válido.|Недействительное зашифрованное сообщение.|加密消息无效。|暗号化メッセージが無効です。
Coffre déjà créé. Actualise Kumo pour le déverrouiller.|Key vault already created. Refresh Kumo to unlock it.|La caja de claves ya existe. Actualiza Kumo para desbloquearla.|Хранилище уже создано. Обнови Kumo, чтобы открыть его.|密钥保管库已存在。请刷新 Kumo 以解锁。|鍵の保管庫は作成済みです。Kumo を再読み込みして解除してください。
Le coffre a changé. Actualise Kumo.|The key vault has changed. Refresh Kumo.|La caja de claves ha cambiado. Actualiza Kumo.|Хранилище изменилось. Обнови Kumo.|密钥保管库已更改。请刷新 Kumo。|鍵の保管庫が変わりました。Kumo を再読み込みしてください。
Les messages privés doivent être chiffrés.|Direct messages must be encrypted.|Los mensajes privados deben estar cifrados.|Личные сообщения должны быть зашифрованы.|私信必须加密。|ダイレクトメッセージは暗号化が必要です。
Ce message existe déjà.|This message already exists.|Este mensaje ya existe.|Это сообщение уже есть.|此消息已存在。|このメッセージは既にあります。
Choisis une phrase secrète de 12 à 256 caractères.|Enter a passphrase of 12 to 256 characters.|Introduce una frase secreta de 12 a 256 caracteres.|Введи фразу от 12 до 256 символов.|请输入 12 到 256 个字符的密语。|12〜256文字の合言葉を入力してください。
Ton message est vide.|Your message is empty.|Tu mensaje está vacío.|Сообщение пустое.|消息为空。|メッセージが空です。
Image invalide ou trop lourde.|Invalid or oversized image.|Imagen no válida o demasiado grande.|Неверное или слишком большое изображение.|图片无效或过大。|画像が無効か大きすぎます。
La conversation a changé. Vérifie le mode choisi.|The conversation has changed. Check the chosen mode.|La conversación ha cambiado. Comprueba el modo elegido.|Беседа изменилась. Проверь выбранный режим.|对话已更改。请检查所选模式。|会話が変わりました。選んだモードを確認してください。
Session fermée.|Session closed.|Sesión cerrada.|Сеанс закрыт.|会话已关闭。|セッションは終了しました。
Le verrouillage des messages privés a changé.|The direct message lock has changed.|El bloqueo de los mensajes privados ha cambiado.|Блокировка личных сообщений изменилась.|私信锁定状态已更改。|ダイレクトメッセージのロック状態が変わりました。
Message indisponible.|Message unavailable.|Mensaje no disponible.|Сообщение недоступно.|消息不可用。|メッセージを利用できません。
Confirme à nouveau le mode sans chiffrement.|Confirm unencrypted mode again.|Vuelve a confirmar el modo sin cifrado.|Подтверди режим без шифрования ещё раз.|请再次确认未加密模式。|暗号化なしのモードをもう一度確認してください。
Le mode a changé. Vérifie le chiffrement.|The mode has changed. Check encryption.|El modo ha cambiado. Comprueba el cifrado.|Режим изменился. Проверь шифрование.|模式已更改。请检查加密设置。|モードが変わりました。暗号化を確認してください。
Modification impossible.|Can't edit.|No se puede modificar.|Изменить нельзя.|无法编辑。|編集できません。
Sondage indisponible en message privé.|Polls aren't available in direct messages.|Las encuestas no están disponibles en mensajes privados.|Опросы недоступны в личных сообщениях.|私信中不支持投票。|ダイレクトメッセージではアンケートを使えません。
Réseau local sans chiffrement. Utilise un mot de passe réservé à Kumo.|Unencrypted local network. Use a password only for Kumo.|Red local sin cifrado. Usa una contraseña exclusiva para Kumo.|Локальная сеть без шифрования. Используй отдельный пароль для Kumo.|本地网络未加密。请使用 Kumo 专用密码。|暗号化されていないローカルネットワークです。Kumo 専用のパスワードを使ってください。
Essaie ton pseudo et vérifie que le compte a été créé sur ce PC.|Try your username and check the account was created on this PC.|Prueba con tu alias y comprueba que la cuenta se creó en este PC.|Попробуй имя пользователя и проверь, что аккаунт создан на этом ПК.|请尝试用户名，并确认账号是在此电脑上创建的。|ユーザー名を試し、この PC で作成したアカウントか確認してください。
Cet aperçu utilise ses propres comptes. Pour ton compte de bureau, ouvre l’application installée.|This preview uses its own accounts. For your desktop account, open the installed app.|Esta vista previa usa sus propias cuentas. Para tu cuenta de escritorio, abre la aplicación instalada.|У этой версии свои аккаунты. Для аккаунта с компьютера открой приложение.|此预览使用独立账号。若要使用桌面账号，请打开已安装的应用。|このプレビューは独自のアカウントを使います。デスクトップのアカウントはインストール版で開いてください。
Ton ami doit avoir un compte sur le même serveur Kumo.|Your friend needs an account on the same Kumo server.|Tu amigo necesita una cuenta en el mismo servidor Kumo.|Другу нужен аккаунт на том же сервере Kumo.|你的朋友需要在同一 Kumo 服务器上拥有账号。|友だちも同じ Kumo サーバーのアカウントが必要です。
Partage sur le réseau local|Local network sharing|Compartir en la red local|Доступ по локальной сети|本地网络共享|ローカルネットワーク共有
Copier le lien|Copy link|Copiar el enlace|Скопировать ссылку|复制链接|リンクをコピー
Adresse d’invitation|Invite address|Dirección de invitación|Адрес приглашения|邀请地址|招待アドレス
Envoie ce lien à un ami sur le même réseau. Garde Kumo ouvert. Le lien expire au plus tard dans 24 h.|Send this link to a friend on the same network. Keep Kumo open. The link expires within 24 hours.|Envía este enlace a un amigo de la misma red. Mantén Kumo abierto. El enlace caduca en 24 h como máximo.|Отправь ссылку другу в той же сети. Не закрывай Kumo. Ссылка действует не более 24 часов.|将此链接发给同一网络中的朋友。请保持 Kumo 打开。链接最多 24 小时后失效。|同じネットワークの友だちにこのリンクを送ってください。Kumo は開いたままにします。リンクは最長24時間で無効になります。
Empreinte SHA-256 du certificat|Certificate SHA-256 fingerprint|Huella SHA-256 del certificado|Отпечаток сертификата SHA-256|证书 SHA-256 指纹|証明書の SHA-256 フィンガープリント
Le navigateur peut signaler un certificat autosigné. Avant de vous connecter, ouvrez les détails du certificat et comparez toute l’empreinte à voix haute ou en personne. Si elle diffère ou reste inaccessible, fermez la page.|The browser may warn about a self-signed certificate. Before signing in, open the certificate details and compare the whole fingerprint aloud or in person. If it differs or can't be seen, close the page.|El navegador puede avisar de un certificado autofirmado. Antes de iniciar sesión, abrid los detalles del certificado y comparad toda la huella en voz alta o en persona. Si difiere o no se puede ver, cerrad la página.|Браузер может предупредить о самоподписанном сертификате. До входа откройте его сведения и сравните весь отпечаток вслух или лично. Если он отличается или недоступен, закройте страницу.|浏览器可能会提示自签名证书。登录前，请打开证书详情，并口头或当面核对完整指纹。如果不一致或无法查看，请关闭页面。|自己署名証明書の警告が出ることがあります。ログイン前に証明書の詳細を開き、フィンガープリント全体を声に出すか対面で比べてください。違う場合や見られない場合はページを閉じてください。
Crée un lien HTTPS valable 24 h sur ton réseau privé. Les personnes qui ont le lien peuvent créer un compte dans leur navigateur.|Create an HTTPS link valid for 24 hours on your private network. Anyone with the link can create an account in their browser.|Crea un enlace HTTPS válido 24 h en tu red privada. Quien tenga el enlace puede crear una cuenta en su navegador.|Создай HTTPS-ссылку на 24 часа в своей сети. Все, у кого она есть, могут создать аккаунт в браузере.|在你的私人网络中创建 24 小时有效的 HTTPS 链接。拥有链接的人可在浏览器中创建账号。|プライベートネットワークで24時間有効な HTTPS リンクを作成します。リンクを知っている人はブラウザーでアカウントを作成できます。
Chaque partage crée un certificat local. Compare son empreinte avec tes amis avant leur première connexion au lien.|Each share creates a local certificate. Compare its fingerprint with your friends before they first use the link.|Cada vez se crea un certificado local. Compara su huella con tus amigos antes de su primera conexión.|При каждом запуске создаётся локальный сертификат. Сравни отпечаток с друзьями до их первого входа.|每次共享都会创建本地证书。朋友首次使用链接前，请与他们核对指纹。|共有するたびにローカル証明書を作成します。友だちが初めて使う前にフィンガープリントを比べてください。
Activer le partage|Start sharing|Activar el uso compartido|Включить доступ|开启共享|共有を開始
Lien copié · partage-le avec tes amis|Link copied · share it with your friends|Enlace copiado · compártelo con tus amigos|Ссылка скопирована · отправь её друзьям|链接已复制 · 分享给你的朋友|リンクをコピーしました・友だちに共有しましょう
Mon lien d’ami|My friend link|Mi enlace de amigo|Моя ссылка для друзей|我的好友链接|フレンドリンク
est disponible. Mets à jour pour continuer.|is available. Update to continue.|está disponible. Actualiza para continuar.|доступна. Обнови, чтобы продолжить.|已发布。请更新后继续。|を利用できます。続けるには更新してください。
Compte Kumo|Kumo account|Cuenta Kumo|Аккаунт Kumo|Kumo 账号|Kumo アカウント
Historique des messages|Message history|Historial de mensajes|История сообщений|消息记录|メッセージ履歴
Message|Message|Mensaje|Сообщение|消息|メッセージ
Suivre le projet|Follow the project|Seguir el proyecto|Следить за проектом|关注项目|プロジェクトを見る
`);
