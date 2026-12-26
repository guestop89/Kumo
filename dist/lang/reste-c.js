'use strict';
// Appels privés, fenêtre du salon vocal, réglages du micro et derniers libellés restés en français.
KumoI18n.add(`
Voir l’appel|View call|Ver la llamada|Открыть звонок|查看通话|通話を表示
Appeler|Call|Llamar|Позвонить|呼叫|通話する
Appel en cours|Calling|Llamando|Идёт вызов|正在呼叫|発信中
Appel entrant|Incoming call|Llamada entrante|Входящий звонок|来电|着信
Appel en cours…|Calling…|Llamando…|Вызов…|正在呼叫…|発信中…
Répondre quittera le vocal actuel.|Answering will make you leave your current voice chat.|Si respondes, saldrás del chat de voz actual.|Если ответишь, ты выйдешь из текущего голосового чата.|接听后你将离开当前语音。|応答すると、今のボイスチャットから抜けます。
Décrocher|Answer|Contestar|Ответить|接听|応答
Parle|Speaking|Hablando|Говорит|正在说话|発言中
Appel vocal entrant|Incoming voice call|Llamada de voz entrante|Входящий голосовой звонок|语音来电|音声通話の着信
Appel sans réponse.|No answer.|Sin respuesta.|Никто не ответил.|无人接听。|応答がありませんでした。
Quitter le vocal actuel pour appeler {name} ?|Leave your current voice chat to call {name}?|¿Salir del chat de voz actual para llamar a {name}?|Выйти из текущего голосового чата, чтобы позвонить {name}?|要离开当前语音来呼叫 {name} 吗？|今のボイスチャットを抜けて {name} に発信しますか？
Appel terminé.|Call ended.|Llamada finalizada.|Звонок завершён.|通话已结束。|通話が終了しました。
Appel refusé.|Call declined.|Llamada rechazada.|Звонок отклонён.|对方拒绝了通话。|通話が拒否されました。
Activées · Appuie pour arrêter|On · Tap to turn off|Activadas · Toca para desactivar|Включены · Нажми, чтобы выключить|已开启 · 轻触关闭|オン · タップでオフ
Désactivées · Appuie pour activer|Off · Tap to turn on|Desactivadas · Toca para activar|Выключены · Нажми, чтобы включить|已关闭 · 轻触开启|オフ · タップでオン
Micro et sensibilité|Mic and sensitivity|Micrófono y sensibilidad|Микрофон и чувствительность|麦克风与灵敏度|マイクと感度
Fréquence, seuil du filtre de bruit et test|Sample rate, noise filter threshold and test|Frecuencia, umbral del filtro de ruido y prueba|Частота, порог шумового фильтра и проверка|采样率、降噪阈值与测试|サンプルレート、ノイズフィルターのしきい値とテスト
Mentionner des membres|Mention members|Mencionar a miembros|Упоминать участников|提及成员|メンバーをメンション
Réglages du vocal|Voice channel settings|Ajustes del canal de voz|Настройки голосового канала|语音频道设置|ボイスチャンネルの設定
Réglages du micro|Mic settings|Ajustes del micrófono|Настройки микрофона|麦克风设置|マイクの設定
Préférences de cet appareil|Preferences for this device|Preferencias de este dispositivo|Настройки этого устройства|此设备的偏好设置|この端末の設定
Microphone|Microphone|Micrófono|Микрофон|麦克风|マイク
Micro par défaut|Default mic|Micrófono predeterminado|Микрофон по умолчанию|默认麦克风|既定のマイク
Micro {n}|Mic {n}|Micrófono {n}|Микрофон {n}|麦克风 {n}|マイク {n}
Fréquence demandée|Requested sample rate|Frecuencia solicitada|Запрошенная частота|请求的采样率|希望するサンプルレート
Le système peut adapter cette fréquence. Les changements de micro et de fréquence prennent effet au prochain appel.|Your system may adjust this rate. Mic and sample rate changes apply from your next call.|El sistema puede ajustar esta frecuencia. Los cambios de micrófono y de frecuencia se aplican en la próxima llamada.|Система может изменить эту частоту. Смена микрофона и частоты вступит в силу со следующего звонка.|系统可能会调整此采样率。更换麦克风或采样率将在下次通话时生效。|このサンプルレートはシステムが調整する場合があります。マイクとサンプルレートの変更は次の通話から反映されます。
Filtrer les sons faibles|Filter out quiet sounds|Filtrar los sonidos débiles|Отсекать тихие звуки|过滤微弱声音|小さな音を除去
Seuil de détection|Detection threshold|Umbral de detección|Порог срабатывания|检测阈值|検出しきい値
Seuil en décibels|Threshold in decibels|Umbral en decibelios|Порог в децибелах|阈值（分贝）|しきい値（デシベル）
Vers −70 dB, le micro détecte les voix faibles. Vers −20 dB, il faut parler plus fort. Active le filtre pour couper les sons sous le seuil.|Near −70 dB, the mic picks up quiet voices. Near −20 dB, you need to speak louder. Turn on the filter to cut sounds below the threshold.|Cerca de −70 dB, el micrófono capta voces débiles. Cerca de −20 dB, tienes que hablar más alto. Activa el filtro para cortar los sonidos por debajo del umbral.|Ближе к −70 дБ микрофон слышит тихие голоса. Ближе к −20 дБ нужно говорить громче. Включи фильтр, чтобы отсекать звуки ниже порога.|接近 −70 dB 时，麦克风能拾取微弱的人声；接近 −20 dB 时，你需要大声一些。开启过滤可去除低于阈值的声音。|−70 dB に近いほど小さな声も拾い、−20 dB に近いほど大きな声で話す必要があります。フィルターをオンにすると、しきい値より小さな音をカットします。
Automatique|Automatic|Automática|Автоматически|自动|自動
Micro sélectionné|Selected mic|Micrófono seleccionado|Выбранный микрофон|所选麦克风|選択したマイク
Micro indisponible|Mic unavailable|Micrófono no disponible|Микрофон недоступен|麦克风不可用|マイクを使用できません
Terminer le test|End test|Terminar la prueba|Завершить проверку|结束测试|テストを終了
Micro indisponible. Vérifie ton autorisation et le périphérique choisi.|Mic unavailable. Check your permission and the selected device.|Micrófono no disponible. Revisa el permiso y el dispositivo elegido.|Микрофон недоступен. Проверь разрешение и выбранное устройство.|麦克风不可用。请检查权限和所选设备。|マイクを使用できません。許可と選択したデバイスを確認してください。
Silence|Silence|Silencio|Тишина|无声音|無音
Le test est local. Aucun son n’est envoyé.|The test stays on your device. No sound is sent.|La prueba es local. No se envía ningún sonido.|Проверка идёт только на устройстве. Звук никуда не отправляется.|测试仅在本机进行，不会发送任何声音。|テストはこの端末内だけで行われ、音声は送信されません。
Filtre indisponible sur cet appareil. Désactive-le pour enregistrer.|The filter isn’t available on this device. Turn it off to save.|El filtro no está disponible en este dispositivo. Desactívalo para guardar.|Фильтр недоступен на этом устройстве. Выключи его, чтобы сохранить.|此设备不支持该过滤功能。请将其关闭后再保存。|この端末ではフィルターを使えません。保存するにはオフにしてください。
Temps passé dans cet appel|Time spent in this call|Tiempo en esta llamada|Время в этом звонке|本次通话时长|この通話の経過時間
Appel privé|Private call|Llamada privada|Личный звонок|私人通话|個人通話
Connexion…|Connecting…|Conectando…|Подключение…|正在连接…|接続中…
Volume à zéro|Volume at zero|Volumen a cero|Громкость на нуле|音量为零|音量ゼロ
En direct|Live|En directo|В эфире|直播中|配信中
Voir le profil de {name}|View {name}’s profile|Ver el perfil de {name}|Открыть профиль {name}|查看 {name} 的个人资料|{name} のプロフィールを見る
Volume de {name}|{name}’s volume|Volumen de {name}|Громкость {name}|{name} 的音量|{name} の音量
{name} (toi)|{name} (you)|{name} (tú)|{name} (ты)|{name}（你）|{name}（あなた）
Regarder le partage de {name}|Watch {name}’s screen|Ver la pantalla de {name}|Смотреть экран {name}|观看 {name} 的共享屏幕|{name} の画面共有を見る
Arrêter|Stop|Detener|Остановить|停止|停止
Regarder|Watch|Ver|Смотреть|观看|見る
Personne en vocal|No one in voice|No hay nadie en la voz|В голосовом никого нет|语音中没有人|ボイスに誰もいません
Réglages audio|Audio settings|Ajustes de audio|Настройки звука|音频设置|オーディオ設定
Raccrocher|Hang up|Colgar|Завершить звонок|挂断|切断
Changer de vocal|Switch voice channel|Cambiar de canal de voz|Перейти в этот голосовой канал|切换语音频道|ボイスチャンネルを切り替える
En rejoignant ce vocal, tu quitteras ton appel actuel.|Joining this voice channel will make you leave your current call.|Al unirte a este canal de voz, saldrás de tu llamada actual.|Подключившись к этому голосовому каналу, ты выйдешь из текущего звонка.|加入此语音频道后，你将离开当前通话。|このボイスチャンネルに参加すると、今の通話から抜けます。
Autorise le micro pour participer et regarder les partages.|Allow your mic to take part and watch screen shares.|Permite el micrófono para participar y ver las pantallas compartidas.|Разреши доступ к микрофону, чтобы участвовать и смотреть трансляции экрана.|允许使用麦克风即可参与并观看共享屏幕。|参加して画面共有を見るには、マイクを許可してください。
Appuie sur un participant ou fais un clic droit pour régler son volume.|Tap a participant or right-click to adjust their volume.|Toca a un participante o haz clic derecho para ajustar su volumen.|Нажми на участника или щёлкни правой кнопкой, чтобы настроить его громкость.|轻触参与者或右键单击即可调节其音量。|参加者をタップするか右クリックで音量を調整できます。
Volume|Volume|Volumen|Громкость|音量|音量
Retour au vocal|Back to voice|Volver a la voz|Назад в голосовой|返回语音|ボイスに戻る
Rejoins le vocal pour regarder ce partage.|Join the voice channel to watch this screen share.|Únete al canal de voz para ver esta pantalla compartida.|Подключись к голосовому каналу, чтобы смотреть этот экран.|加入语音频道即可观看此共享屏幕。|この画面共有を見るにはボイスチャンネルに参加してください。
Ce partage n’est pas encore disponible.|This screen share isn’t available yet.|Esta pantalla compartida aún no está disponible.|Эта трансляция экрана пока недоступна.|此共享屏幕暂不可用。|この画面共有はまだ見られません。
Les participants actuels du vocal et ceux qui le rejoindront pourront regarder la fenêtre ou l’écran choisi. Le son du système reste privé. Ferme les contenus sensibles avant de continuer.|Everyone in the voice channel now and anyone who joins later will be able to watch the window or screen you choose. System audio stays private. Close anything sensitive before you continue.|Quienes están en el canal de voz y quienes se unan después podrán ver la ventana o la pantalla que elijas. El sonido del sistema sigue siendo privado. Cierra el contenido sensible antes de continuar.|Все участники голосового канала, и нынешние, и новые, смогут видеть выбранное окно или экран. Системный звук останется приватным. Закрой всё личное, прежде чем продолжить.|语音频道中现有的和之后加入的参与者都能看到你选择的窗口或屏幕。系统声音不会共享。继续前请关闭敏感内容。|ボイスチャンネルの参加者と後から参加する人は、選んだウィンドウや画面を見られます。システムの音は共有されません。続ける前に、見られたくない内容は閉じてください。
Filtre audio indisponible. Désactive-le dans les réglages du micro.|Audio filter unavailable. Turn it off in your mic settings.|Filtro de audio no disponible. Desactívalo en los ajustes del micrófono.|Аудиофильтр недоступен. Выключи его в настройках микрофона.|音频过滤不可用。请在麦克风设置中将其关闭。|オーディオフィルターを使えません。マイクの設定でオフにしてください。
Micro introuvable. Choisis le micro par défaut.|Mic not found. Choose the default mic.|No se encuentra el micrófono. Elige el micrófono predeterminado.|Микрофон не найден. Выбери микрофон по умолчанию.|找不到麦克风。请选择默认麦克风。|マイクが見つかりません。既定のマイクを選んでください。
Liaison vocale interrompue. Nouvelle tentative en cours…|Voice connection lost. Trying again…|Se ha perdido la conexión de voz. Reintentando…|Голосовая связь прервалась. Пробуем снова…|语音连接中断，正在重试…|音声接続が切れました。再接続しています…
`);
