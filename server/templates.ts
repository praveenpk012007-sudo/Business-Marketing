import type { DraftFollowupRequest, DraftFollowupResponse } from '../src/types/lead.ts';

function stageCue(stage: DraftFollowupRequest['stage']): string {
  switch (stage) {
    case 'new':
      return 'thank you for enquiring about';
    case 'contacted':
      return 'following up on our earlier conversation regarding';
    case 'demo_attended':
      return 'hope you found the demo session helpful for';
    case 'fee_discussed':
      return 'checking in after sharing details for';
    case 'enrolled':
      return 'welcoming you to';
    case 'lost':
      return 'checking in again regarding';
  }
}

export function buildTemplateDraft(req: DraftFollowupRequest, fallbackReason?: string): DraftFollowupResponse {
  const centre = req.centreName?.trim() || 'our coaching centre';
  const name = req.leadName.trim();
  const course = req.courseInterest.trim();
  const cue = stageCue(req.stage);

  const usedFacts = [
    `Name: ${name}`,
    `Course: ${course}`,
    `Stage: ${req.stage.replace('_', ' ')}`,
    req.demoAttended ? 'Demo attended: Yes' : 'Demo attended: Not yet',
  ];

  let subject = `Follow-up on your ${course} enquiry`;
  let message = '';

  if (req.language === 'tamil') {
    subject = `${course} பயிற்சி வகுப்பு தொடர்பான தகவல்`;
    if (req.channel === 'call') {
      message = `வணக்கம் ${name}, ${centre}-இலிருந்து பேசுகிறோம். நீங்கள் விசாரித்த ${course} வகுப்பு குறித்து பேச அழைத்தோம்.${req.demoAttended ? ' சமீபத்திய டெமோ வகுப்பு உங்களுக்கு பயனுள்ளதாக இருந்ததா எனத் தெரிந்துகொள்ள விரும்புகிறோம்.' : ' உங்களுக்கு வசதியான நேரத்தில் ஒரு இலவச டெமோ வகுப்பில் கலந்துகொள்ள விருப்பமா?'} உங்கள் சந்தேகங்களைத் தெளிவுபடுத்த நாங்கள் தயாராக உள்ளோம்.`;
    } else if (req.channel === 'email') {
      message = `வணக்கம் ${name},\n\n${centre} சார்பாக வாழ்த்துகள். உங்கள் ${course} பயிற்சி வகுப்பு விசாரணை தொடர்பாக இந்த மின்னஞ்சலை அனுப்புகிறோம்.\n\n${req.demoAttended ? 'டெமோ வகுப்பிற்குப் பிறகு உங்களுக்கு ஏதேனும் கேள்விகள் இருந்தால் எங்களுக்குத் தெரிவிக்கவும்.' : 'நீங்கள் விரும்பினால், அடுத்த டெமோ வகுப்பு நேரத்தை உங்களுடன் பகிர்ந்துகொள்கிறோம்.'}\n\nநன்றி,\n${centre}`;
    } else {
      message = `வணக்கம் ${name}, ${centre}-இலிருந்து தொடர்பு கொள்கிறோம். நீங்கள் கேட்ட ${course} வகுப்பு குறித்து சிறிய நினைவூட்டல்.${req.demoAttended ? ' டெமோ வகுப்பு பற்றி உங்கள் கருத்து என்ன?' : ' இலவச டெமோ வகுப்பில் இணைய உங்களுக்கு வசதியான நேரம் எது?'} தயவுசெய்து பதிலளிக்கவும்.`;
    }
  } else if (req.language === 'tanglish') {
    subject = `${course} enquiry follow-up — ${centre}`;
    if (req.channel === 'call') {
      message = `Vanakkam ${name}, ${centre}-la irundhu pesurom. Neenga enquire panna ${course} course pathi follow up panna call panninom.${req.demoAttended ? ' Demo class ungalukku epdi irundhuchu nu feedback therinjikka virumbinom.' : ' Free demo session attend panna ungalukku convenient timing enna nu sollunga.'} Edhavadhu doubts irundha kelunga, help panna ready-aa irukkom.`;
    } else if (req.channel === 'email') {
      message = `Vanakkam ${name},\n\n${centre}-la irundhu unga ${course} enquiry pathi follow up panrom.\n\n${req.demoAttended ? 'Demo session attend pannadhukku nandri. Batch timing alladhu syllabus pathi edhavadhu doubts irundha reply pannunga.' : 'Ungalukku free demo session arrange panna mudiyum. Convenient-ana day & time sollunga.'}\n\nNandri,\n${centre}`;
    } else {
      message = `Vanakkam ${name}! ${centre}-la irundhu message panrom. Neenga enquire panna ${course} course pathi oru quick follow-up.${req.demoAttended ? ' Demo class epdi irundhuchu? Next step pathi pesalama?' : ' Free demo class attend panna ungalukku eppo convenient-aa irukkum?'} Reply pannunga.`;
    }
  } else {
    // English
    if (req.channel === 'call') {
      message = `Hello ${name}, calling from ${centre} — ${cue} ${course}. ${req.demoAttended ? 'I wanted to check how you found the demo session and answer any questions you may have.' : 'Would you like us to schedule a free demo session at a time convenient for you?'} Let me know what works best for you.`;
    } else if (req.channel === 'email') {
      message = `Hi ${name},\n\nGreetings from ${centre}. I am ${cue} your ${course} enquiry.\n\n${req.demoAttended ? 'Thank you for attending the demo session. Please let us know if you have any questions about the curriculum or batch schedule.' : 'If you would like to attend an upcoming demo class, reply with a preferred day and time and we will share the options.'}\n\nWarm regards,\n${centre}`;
    } else {
      message = `Hi ${name}, reaching out from ${centre} — ${cue} ${course}. ${req.demoAttended ? 'Hope the demo session was helpful! Happy to answer any questions you have.' : 'Would you like to book a quick demo session this week? Let us know a convenient time.'}`;
    }
  }

  return {
    subject,
    message,
    usedFacts,
    generationSource: 'template',
    ...(fallbackReason ? { fallbackReason } : {}),
  };
}
