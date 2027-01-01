// Adopter guides: short, practical, general advice that shelters and vets
// broadly agree on. Served as static pages under /guides (good for search
// traffic) and linked from the Community "Guides" tab.
//
// Keep these conservative: general information only, no dosing, no
// diagnoses. Anything medical points the reader to their vet.

export type GuideSection = {
  heading: string
  paragraphs?: string[]
  bullets?: string[]
}

export type Guide = {
  slug: string
  title: string
  summary: string
  icon: string
  minutes: number
  forWho: 'Dogs' | 'Cats' | 'Dogs & cats'
  /** Topic the "Ask the community" button opens the composer with. */
  topic: 'advice' | 'training' | 'health' | 'general'
  sections: GuideSection[]
}

export const GUIDES: Guide[] = [
  {
    slug: 'first-weeks-with-a-rescue-dog',
    title: 'The first weeks with a rescue dog',
    summary: 'What to expect in the first days, weeks and months, and how to make the move easier.',
    icon: '🐕',
    minutes: 4,
    forWho: 'Dogs',
    topic: 'training',
    sections: [
      {
        heading: 'Expect an adjustment period',
        paragraphs: [
          'Many shelters describe the "3-3-3" pattern: about 3 days to decompress, 3 weeks to learn your routine, and 3 months to feel fully at home. Every dog is different, but it is normal for a new dog to seem quiet, nervous, or not quite themselves at first.',
          'Behavior you see in week one is often not the dog you will have in month three. Give it time before deciding what your dog is "like".',
        ],
      },
      {
        heading: 'The first few days',
        bullets: [
          'Set up a quiet spot (a crate with the door open, or a bed in a calm corner) where your dog can retreat and is not disturbed.',
          'Keep things low-key: skip the dog park, big visits from friends, and long outings for now.',
          'Feed the same food the shelter or foster used, and change foods gradually over a week or so if you switch.',
          'Take them out to potty often and on a regular schedule, even if they were house-trained before. Accidents are common during a move.',
          'Use a well-fitted harness or collar and leash every time you go outside. New dogs can bolt when startled.',
        ],
      },
      {
        heading: 'The first few weeks',
        bullets: [
          'Keep a predictable routine for meals, walks, play and bedtime. Routine is what helps a dog relax.',
          'Start short, positive training sessions using treats and praise. Sit, come and a settle on a mat are good first skills.',
          'Introduce new people, places and other dogs slowly, and watch for signs of stress like lip licking, yawning, a tucked tail or turning away.',
          'Book a vet visit to get to know your vet and go over the records from the rescue.',
        ],
      },
      {
        heading: 'Safety basics',
        bullets: [
          'Put an ID tag with your phone number on the collar from day one.',
          'If your dog is microchipped, register the chip in your name (or update the contact details) right away.',
          'Supervise time with children and other pets until you know how your dog handles them.',
        ],
      },
      {
        heading: 'When to ask for help',
        paragraphs: [
          'Reach out to your rescue, your vet, or a certified trainer or behaviorist if you see aggression, severe fear, or anything that worries you. Most rescues would much rather hear from you early.',
        ],
      },
    ],
  },
  {
    slug: 'bringing-home-a-cat',
    title: 'Bringing home a new cat',
    summary: 'Set up a safe room, let your cat come to you, and expand their world at their pace.',
    icon: '🐈',
    minutes: 3,
    forWho: 'Cats',
    topic: 'advice',
    sections: [
      {
        heading: 'Start with one room',
        paragraphs: [
          'Moving is stressful for cats. Instead of giving a new cat the whole house, start them in one quiet room with everything they need. A smaller space helps them feel secure.',
        ],
        bullets: [
          'Litter box, placed away from the food and water',
          'Food and water bowls',
          'Somewhere to hide, like a covered bed or a box on its side',
          'A scratching post and a few toys',
          'Something high to perch on if you can',
        ],
      },
      {
        heading: 'Let them set the pace',
        bullets: [
          'Hiding for the first few days is normal. Sit in the room, talk softly, and let the cat approach you.',
          'Offer treats and short play sessions with a wand toy to build trust.',
          'When your cat is eating, using the litter box and exploring the room confidently, open the door and let them explore more of the home.',
        ],
      },
      {
        heading: 'Litter box basics',
        bullets: [
          'A common guideline is one litter box per cat, plus one extra.',
          'Scoop daily, and keep boxes in quiet spots the cat can reach easily.',
          'Sudden changes in litter box habits can be a sign of a health problem, so mention them to your vet.',
        ],
      },
      {
        heading: 'Call your vet if',
        paragraphs: [
          'Your new cat has not eaten for a day or more, strains in the litter box, or seems unwell. Cats can get sick quickly when they stop eating, so it is worth a call.',
        ],
      },
    ],
  },
  {
    slug: 'introducing-a-new-pet',
    title: 'Introducing a new pet to the pets you have',
    summary: 'Slow, supervised introductions prevent most problems between dogs, cats and other pets.',
    icon: '🤝',
    minutes: 4,
    forWho: 'Dogs & cats',
    topic: 'training',
    sections: [
      {
        heading: 'Go slowly',
        paragraphs: [
          'The most common mistake is rushing. Introductions can take days for some pets and weeks for others. A calm, slow start is much easier than fixing a bad first meeting.',
        ],
      },
      {
        heading: 'Dog to dog',
        bullets: [
          'Have the first meeting on neutral ground, like a quiet street, rather than at home.',
          'Walk the dogs side by side at a distance, with a person for each dog, and let them get closer as they relax.',
          'Keep leashes loose, keep greetings short, and reward calm behavior.',
          'At home, pick up toys, food bowls and chews at first so there is nothing to guard.',
        ],
      },
      {
        heading: 'Cat to cat',
        bullets: [
          'Keep the new cat in their own room at first.',
          'Swap scents by trading bedding or rubbing a cloth on one cat and leaving it near the other.',
          'Feed them on opposite sides of a closed door, then try seeing each other through a gate or a door opened a crack.',
          'Move to short, supervised time together only when both cats are relaxed.',
        ],
      },
      {
        heading: 'Dogs and cats',
        bullets: [
          'Keep the dog on a leash for early meetings, and reward the dog for looking away from the cat and staying calm.',
          'Make sure the cat always has an escape route and high places the dog cannot reach.',
          'Keep the cat\'s litter box and food where the dog cannot get to them.',
          'Do not leave them alone together until you are confident they are comfortable.',
        ],
      },
      {
        heading: 'Signs to slow down',
        paragraphs: [
          'Stiff body, hard staring, growling, hissing, raised hair, or a pet who stops eating or hides all the time are signs to back up a step. Ask your rescue or a trainer for help if things are not improving.',
        ],
      },
    ],
  },
  {
    slug: 'pet-proofing-your-home',
    title: 'Pet-proofing your home',
    summary: 'Common household dangers for dogs and cats, and who to call in an emergency.',
    icon: '🏠',
    minutes: 3,
    forWho: 'Dogs & cats',
    topic: 'health',
    sections: [
      {
        heading: 'Foods to keep out of reach',
        bullets: [
          'Chocolate',
          'Xylitol (a sweetener in some sugar-free gum, candy, baked goods and peanut butters)',
          'Grapes and raisins',
          'Onions, garlic and chives',
          'Alcohol',
          'Macadamia nuts',
          'Cooked bones, which can splinter',
        ],
      },
      {
        heading: 'Around the house',
        bullets: [
          'Human medications, including pain relievers, are a common cause of pet poisoning. Keep them in closed cabinets.',
          'Lilies are extremely dangerous to cats. Even a small amount of pollen or water from the vase can cause kidney failure.',
          'Keep cleaning products, antifreeze, rodent bait and insect poisons out of reach.',
          'Tuck away electrical cords, hair ties, string, yarn and small toys that can be chewed or swallowed.',
          'Check that window screens are secure and that fences and gates have no gaps.',
        ],
      },
      {
        heading: 'If you think your pet ate something toxic',
        paragraphs: [
          'Call your vet or an emergency vet right away. Do not wait for symptoms, and do not try to make your pet vomit unless a vet tells you to.',
          'You can also call the ASPCA Animal Poison Control Center at (888) 426-4435 or the Pet Poison Helpline at (855) 764-7661. Both are open 24 hours and may charge a consultation fee.',
        ],
      },
    ],
  },
  {
    slug: 'questions-to-ask-before-adopting',
    title: 'Questions to ask before you adopt',
    summary: 'What to ask a rescue or shelter so you know what to expect and whether a pet fits your life.',
    icon: '📝',
    minutes: 3,
    forWho: 'Dogs & cats',
    topic: 'advice',
    sections: [
      {
        heading: 'About the pet',
        bullets: [
          'How long have they been in the shelter or foster home, and what do you know about their history?',
          'How do they do with children, dogs, cats and strangers? Has that been tested, or is it a guess?',
          'What is their energy level, and how much exercise do they need?',
          'Are they house-trained or litter-trained? Do they know any cues?',
          'Is there anything that scares them or that they do not like, such as being handled, car rides or loud noises?',
        ],
      },
      {
        heading: 'Health',
        bullets: [
          'Can I have copies of their medical records and vaccination history?',
          'Are they spayed or neutered and microchipped?',
          'Do they have any ongoing health conditions, medications or special diets?',
        ],
      },
      {
        heading: 'The adoption itself',
        bullets: [
          'What does the adoption fee include?',
          'What happens if it does not work out? Is there a return policy or support after adoption?',
          'Can I meet them more than once, or bring my own dog for a meet-and-greet?',
        ],
      },
      {
        heading: 'Questions for yourself',
        bullets: [
          'Does my lease or HOA allow this pet?',
          'Who will care for them when I travel or work long days?',
          'Can I budget for food, routine vet care and unexpected vet bills?',
        ],
      },
    ],
  },
  {
    slug: 'new-pet-checklist',
    title: 'Day-one checklist for a new pet',
    summary: 'The supplies to have ready before your new dog or cat comes home.',
    icon: '✅',
    minutes: 2,
    forWho: 'Dogs & cats',
    topic: 'general',
    sections: [
      {
        heading: 'For dogs',
        bullets: [
          'Collar with an ID tag, plus a well-fitted harness and leash',
          'Crate or bed for a quiet resting spot',
          'Food (ideally the same one the shelter used), and food and water bowls',
          'Poop bags',
          'A few sturdy chew toys',
          'Treats for training',
        ],
      },
      {
        heading: 'For cats',
        bullets: [
          'Litter box, litter and a scoop',
          'Carrier for the ride home and vet visits',
          'Food, and food and water bowls',
          'Scratching post or pad',
          'Hiding spot and a few toys, like a wand toy',
        ],
      },
      {
        heading: 'For everyone',
        bullets: [
          'Enzyme cleaner for accidents',
          'Your vet\'s number and the nearest emergency vet\'s number saved in your phone',
          'Microchip registration updated with your contact details',
          'Copies of the pet\'s records from the rescue',
        ],
      },
    ],
  },
]

export function findGuide(slug: string) {
  return GUIDES.find(g => g.slug === slug) ?? null
}
