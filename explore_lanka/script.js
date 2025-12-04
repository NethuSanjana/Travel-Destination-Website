// Ensure scripts run after DOM is fully loaded
document.addEventListener('DOMContentLoaded', () => {
  const visibilityState = (() => {
    const ensureFlags = card => {
      if (!card.dataset.hiddenBySearch) card.dataset.hiddenBySearch = 'false';
      if (!card.dataset.hiddenByCategory) card.dataset.hiddenByCategory = 'false';
    };

    const recompute = card => {
      ensureFlags(card);
      const hidden =
        card.dataset.hiddenBySearch === 'true' || card.dataset.hiddenByCategory === 'true';
      card.style.display = hidden ? 'none' : '';
      card.style.visibility = hidden ? 'hidden' : 'visible';
    };

    const hideForSearch = (card, hidden) => {
      card.dataset.hiddenBySearch = hidden ? 'true' : 'false';
      recompute(card);
    };

    const hideForCategory = (card, hidden) => {
      card.dataset.hiddenByCategory = hidden ? 'true' : 'false';
      recompute(card);
    };

    const isVisible = card => {
      ensureFlags(card);
      return card.dataset.hiddenBySearch !== 'true' && card.dataset.hiddenByCategory !== 'true';
    };

    const prepare = cards => cards.forEach(ensureFlags);

    return { hideForSearch, hideForCategory, isVisible, ensureFlags, prepare };
  })();

  const animateCardReveal = card => {
    card.style.opacity = '0';
    requestAnimationFrame(() => {
      card.style.transition = 'opacity 0.3s ease';
      card.style.opacity = '1';
    });
  };

  const initSearchBlocks = () => {
    const params = new URLSearchParams(window.location.search);
    const initialQuery = (params.get('search') || '').trim();
    let initialApplied = false;
    const targetMap = new Map();

    const getTargetConfig = (selector, containerSelector) => {
      if (!selector) return null;
      const key = `${selector}|${containerSelector || ''}`;
      if (targetMap.has(key)) return targetMap.get(key);

      const getCards = () => Array.from(document.querySelectorAll(selector));
      const resolveContainer = () => {
        if (containerSelector) return document.querySelector(containerSelector);
        const firstCard = getCards()[0];
        return firstCard ? firstCard.parentElement : null;
      };

      let emptyState = null;
      const ensureEmptyState = () => {
        const container = resolveContainer();
        if (!container) return null;
        if (!emptyState || !container.contains(emptyState)) {
          emptyState = container.querySelector('.search-empty-state');
          if (!emptyState) {
            emptyState = document.createElement('p');
            emptyState.className = 'search-empty-state';
            emptyState.textContent = 'No matching items. Try another search.';
            container.appendChild(emptyState);
          }
        }
        return emptyState;
      };

      const filterCards = query => {
        const normalized = (query || '').trim().toLowerCase();
        const cards = getCards();

        if (!cards.length) {
          const empty = ensureEmptyState();
          if (empty) empty.style.display = normalized ? 'block' : 'none';
          return;
        }

        cards.forEach(card => {
          visibilityState.ensureFlags(card);
          const haystack =
            card.dataset.searchIndex ||
            (card.dataset.searchIndex = card.textContent.toLowerCase());
          const matches = !normalized || haystack.includes(normalized);
          visibilityState.hideForSearch(card, !matches);
        });

        const empty = ensureEmptyState();
        if (empty) {
          const hasVisible = cards.some(card => visibilityState.isVisible(card));
          empty.style.display = hasVisible ? 'none' : 'block';
        }
      };

      const config = { filterCards };
      targetMap.set(key, config);
      return config;
    };

    document.querySelectorAll('[data-search-target]').forEach(group => {
      const selector = group.dataset.searchTarget;
      const containerSelector = group.dataset.searchContainer;
      const targetConfig = getTargetConfig(selector, containerSelector);
      const input = group.querySelector('input');
      if (!targetConfig || !input) return;
      const button = group.querySelector('button');

      const runFilter = () => targetConfig.filterCards(input.value);

      input.addEventListener('input', runFilter);
      if (button) {
        button.addEventListener('click', event => {
          event.preventDefault();
          runFilter();
        });
      }

      if (!initialApplied && initialQuery) {
        input.value = initialQuery;
        runFilter();
        initialApplied = true;
      } else if (!initialQuery) {
        runFilter();
      }
    });
  };

  // Load header.html and initialize header/hero interactions
  fetch('header.html')
    .then(response => {
      if (!response.ok) throw new Error('header.html not found');
      return response.text();
    })
    .then(data => {
      const headerContainer = document.getElementById('header-container');
      if (!headerContainer) return;

      headerContainer.innerHTML = data;

      // Highlight active nav item based on current page
      const currentPath = window.location.pathname.split('/').pop() || 'index.html';
      const currentHash = window.location.hash || '';
      const navLinks = headerContainer.querySelectorAll('.main-nav a');
      navLinks.forEach(link => {
        const linkUrl = new URL(link.getAttribute('href'), window.location.origin);
        const linkPath = linkUrl.pathname.split('/').pop() || 'index.html';
        const linkHash = linkUrl.hash || '';

        let isActive = false;

        if (linkPath === currentPath) {
          if (linkHash) {
            const normalizedHash = currentHash || '#top';
            const normalizedLinkHash = linkHash === '#top' ? '#top' : linkHash;
            isActive = normalizedLinkHash === normalizedHash;
          } else {
            isActive = !currentHash || currentPath !== 'index.html';
          }
        }

        const mapPaths = () => {
          if (currentPath.startsWith('place-') && linkPath === 'places.html' && !linkHash) return true;
          if (currentPath.startsWith('hotel-') && linkPath === 'hotels.html' && !linkHash) return true;
          if (currentPath.startsWith('guide-') && linkPath === 'guides.html' && !linkHash) return true;
          return false;
        };

        if (!isActive && mapPaths()) {
          isActive = true;
        }

        link.classList.toggle('active', isActive);
      });

      // Add navigation to city buttons in hero (only on pages that have them)
      const cityRoutes = {
        Ella: 'place-ella.html',
        Kandy: 'place-kandy.html',
        Galle: 'place-galle.html',
      };
      document.querySelectorAll('.city-btn').forEach(btn => {
        const route = cityRoutes[btn.textContent.trim()];
        if (route) {
          btn.addEventListener('click', () => {
            window.location.href = route;
          });
        }
      });

      // Hero search button (redirects to places page with optional query)
      const heroSearchButton = document.querySelector('.btn-search');
      if (heroSearchButton) {
        heroSearchButton.addEventListener('click', () => {
          const input = document.querySelector('.hero-search input');
          const val = input ? input.value.trim() : '';
          const target = val ? `places.html?search=${encodeURIComponent(val)}` : 'places.html';
          window.location.href = target;
        });
      }
    })
    .catch(err => {
      console.error('Failed to load header:', err);
      const headerContainer = document.getElementById('header-container');
      if (headerContainer) {
        headerContainer.innerHTML = '<h2>⚠️ Header failed to load</h2>';
      }
    });

  // Redirect destination cards to places page
  document.querySelectorAll('.destination-card').forEach(card => {
    card.style.cursor = 'pointer';
    card.addEventListener('click', () => {
      window.location.href = 'places.html';
    });
  });

  // Redirect cafe cards to cafes page
  const cafeRoutes = {
    Ella: 'cafe-ella.html',
    Kandy: 'cafe-kandy.html',
    Galle: 'cafe-galle.html',
  };
  document.querySelectorAll('.cafe-card').forEach(card => {
    card.style.cursor = 'pointer';
    card.addEventListener('click', () => {
      const externalLink = card.dataset.externalLink;
      if (externalLink) {
        window.open(externalLink, '_blank', 'noopener,noreferrer');
        return;
      }
      const city = card.dataset.city || card.querySelector('p')?.textContent?.trim();
      const route = city && cafeRoutes[city] ? cafeRoutes[city] : 'cafes.html';
      window.location.href = route;
    });
  });

  // Redirect hotel cards to hotels page
  document.querySelectorAll('.hotel-card').forEach(card => {
    card.style.cursor = 'pointer';
    card.addEventListener('click', () => {
      window.location.href = 'hotels.html';
    });
  });

  // (Optional) hook for tour guide filter button - currently no popup
  // You can add real filter logic here later if needed.
  const filterButton = document.querySelector('.guides-apply-btn');
  if (filterButton) {
    filterButton.addEventListener('click', () => {
      // Placeholder: implement filtering logic here
    });
  }

  // Place category filtering for place-ella.html
  const placeCategoryButtons = document.querySelectorAll('.city-subcategory[data-filter]');
  const placeCards = document.querySelectorAll('.place-card[data-category]');

  visibilityState.prepare(Array.from(placeCards));

  if (placeCategoryButtons.length > 0 && placeCards.length > 0) {
    const defaultPlaceButton =
      Array.from(placeCategoryButtons).find(btn => btn.dataset.filter === 'all') ||
      placeCategoryButtons[0];
    if (defaultPlaceButton) {
      defaultPlaceButton.classList.add('active-chip');
    }

    placeCategoryButtons.forEach(button => {
      button.addEventListener('click', () => {
        const filter = button.getAttribute('data-filter');

        // Update active state
        placeCategoryButtons.forEach(btn => {
          btn.classList.remove('active-chip');
        });
        button.classList.add('active-chip');

        // Filter places
        placeCards.forEach(card => {
          const category = card.getAttribute('data-category');
          const matches = filter === 'all' || category === filter;
          visibilityState.hideForCategory(card, !matches);
          if (matches && visibilityState.isVisible(card)) {
            animateCardReveal(card);
          }
        });
      });
    });
  }

  // Hotel category filtering (hotel pages)
  const hotelCategoryButtons = document.querySelectorAll('.hotel-subcategory-list .city-subcategory[data-filter]');
  const hotelCards = document.querySelectorAll('.hotel-detail-section .place-card[data-category]');

  visibilityState.prepare(Array.from(hotelCards));

  if (hotelCategoryButtons.length > 0 && hotelCards.length > 0) {
    const hotelAllButton =
      Array.from(hotelCategoryButtons).find(btn => btn.dataset.filter === 'all') ||
      hotelCategoryButtons[0];
    if (hotelAllButton) hotelAllButton.classList.add('active-chip');

    hotelCategoryButtons.forEach(button => {
      button.addEventListener('click', () => {
        const filter = button.getAttribute('data-filter');

        hotelCategoryButtons.forEach(btn => btn.classList.remove('active-chip'));
        button.classList.add('active-chip');

        hotelCards.forEach(card => {
          const category = card.getAttribute('data-category');
          const matches = filter === 'all' || category === filter;
          visibilityState.hideForCategory(card, !matches);
          if (matches && visibilityState.isVisible(card)) {
            animateCardReveal(card);
          }
        });
      });
    });
  }

  // Featured hotels on hotels.html
  const featuredHotelsContainer = document.getElementById('featured-hotels');
  if (featuredHotelsContainer) {
    const hotelPool = [
      // Ella
      {
        name: 'Hide-Ella Hotel & Resort',
        location: 'Ella',
        blurb: 'Glass-fronted suites surrounded by tea estates and private plunge pools.',
        image: 'Resources/hotels/ella/hide-ella-hotel-resort.png.jpg',
        link: 'https://www.tripadvisor.com/Hotel_Review-g616035-d23895393-Reviews-Hide_Ella_Hotel_Resort-Ella_Uva_Province.html'
      },
      {
        name: 'EKHO Ella',
        location: 'Ella',
        blurb: 'Panoramic vistas, modern rooms and railway-inspired design overlooking the hills.',
        image: 'Resources/hotels/ella/ekho-ella.png',
        link: 'https://www.tripadvisor.com/Hotel_Review-g616035-d14968612-Reviews-EKHO_Ella-Ella_Uva_Province.html'
      },
      {
        name: 'Morning Dew Boutique Hotel',
        location: 'Ella',
        blurb: 'Intimate boutique stay with cozy terraces, infinity pool and curated breakfasts.',
        image: 'Resources/hotels/ella/morning%20dew.png',
        link: 'https://www.tripadvisor.com/Hotel_Review-g616035-d8431243-Reviews-Morning_Dew_Boutique_Hotel-Ella_Uva_Province.html'
      },
      {
        name: 'O2 Villas Ella',
        location: 'Ella',
        blurb: 'Private villas with forest views, plunge pools and on-call butler service.',
        image: 'Resources/hotels/ella/02%20villas.png',
        link: 'https://www.tripadvisor.com/Hotel_Review-g616035-d20125671-Reviews-O2_Villas_Ella-Ella_Uva_Province.html'
      },
      {
        name: 'Zion View Ella Green Retreat',
        location: 'Ella',
        blurb: 'Family-run guesthouse with yoga decks, airy rooms and a stunning Ella Gap outlook.',
        image: 'Resources/hotels/ella/zion-view-ella-green.jpg',
        link: 'https://www.tripadvisor.com/Hotel_Review-g616035-d1236751-Reviews-Zion_View_Ella_Green_Retreat-Ella_Uva_Province.html'
      },
      {
        name: 'Winwood Ella',
        location: 'Ella',
        blurb: 'Stylish mid-range retreat with rooftop bar, cowork spaces and sunset decks.',
        image: 'Resources/hotels/ella/windwood-lla.png',
        link: 'https://www.tripadvisor.com/Hotel_Review-g616035-d26787234-Reviews-Winwood_Ella-Ella_Uva_Province.html'
      },
      {
        name: 'Majentra Ella',
        location: 'Ella',
        blurb: 'New hillside sanctuary featuring minimalist suites, spa rituals and valley panoramas.',
        image: 'Resources/hotels/ella/majenta-ella.png',
        link: 'https://www.tripadvisor.com/Hotel_Review-g616035-d28027742-Reviews-Majentra_Ella-Ella_Uva_Province.html'
      },
      {
        name: 'Chill Ville Hotel',
        location: 'Ella',
        blurb: 'Budget-friendly cabanas with infinity pool, rustic dining and warm local hosts.',
        image: 'Resources/hotels/ella/chill%20ville.png',
        link: 'https://www.tripadvisor.com/Hotel_Review-g616035-d1599719-Reviews-Chill_Ville_Hotel-Ella_Uva_Province.html'
      },
      // Kandy
      {
        name: 'Grand Serendib Hotel',
        location: 'Kandy',
        blurb: 'Modern stay minutes from the lake with rooftop dining and skyline views.',
        image: 'Resources/hotels/kandy/grand-serendib-hotel.png.jpg',
        link: 'https://www.tripadvisor.com/Hotel_Review-g304138-d25367549-Reviews-Grand_Serendib_Hotel-Kandy_Kandy_District_Central_Province.html'
      },
      {
        name: 'The Radh',
        location: 'Kandy',
        blurb: 'Boutique heritage gem near the Temple of the Tooth with plunge pools and butler service.',
        image: 'Resources/hotels/kandy/the-radh.jpg',
        link: 'https://www.tripadvisor.com/Hotel_Review-g304138-d15149838-Reviews-The_Radh-Kandy_Kandy_District_Central_Province.html'
      },
      {
        name: 'Amaya Hills Kandy',
        location: 'Kandy',
        blurb: 'Resort-in-the-clouds pairing regal interiors with a spectacular hilltop infinity pool.',
        image: 'Resources/hotels/kandy/amaya-hills.jpg',
        link: 'https://www.tripadvisor.com/Hotel_Review-g12220047-d480276-Reviews-Amaya_Hills_Kandy-Heerassagala_Kandy_Kandy_District_Central_Province.html'
      },
      {
        name: 'Radisson Hotel Kandy',
        location: 'Kandy',
        blurb: 'Contemporary escape with rooftop pool, sunset bar and city panoramas.',
        image: 'Resources/hotels/kandy/radisson.png',
        link: 'https://www.tripadvisor.com/Hotel_Review-g304138-d7729062-Reviews-Radisson_Hotel_Kandy-Kandy_Kandy_District_Central_Province.html'
      },
      {
        name: 'The Trees Kandy',
        location: 'Kandy',
        blurb: 'Design-forward jungle retreat offering just a handful of villas amid cinnamon groves.',
        image: 'Resources/hotels/kandy/trees%20kenady.png',
        link: 'https://www.tripadvisor.com/Hotel_Review-g304138-d27146644-Reviews-The_Trees_Kandy-Kandy_Kandy_District_Central_Province.html'
      },
      {
        name: "Earl's Regent Hotel",
        location: 'Kandy',
        blurb: 'Grand columns, Ayurvedic spa and lagoon-style pool overlooking the mountains.',
        image: 'Resources/hotels/kandy/earl-s-regent-hotel.jpg',
        link: 'https://www.tripadvisor.com/Hotel_Review-g304138-d5566703-Reviews-Earl_s_Regent_Hotel-Kandy_Kandy_District_Central_Province.html'
      },
      {
        name: 'Rivora Heights',
        location: 'Kandy',
        blurb: 'Stylish hillside hideaway with sunset terraces, plunge pool and curated day trips.',
        image: 'Resources/hotels/kandy/rivora.png',
        link: 'https://www.tripadvisor.com/Hotel_Review-g304138-d25308618-Reviews-Rivora_Heights-Kandy_Kandy_District_Central_Province.html'
      },
      {
        name: 'Mahaweli Reach Hotel',
        location: 'Kandy',
        blurb: 'Iconic riverside legend with colonial suites, river cruises and candlelit dining.',
        image: 'Resources/hotels/kandy/mahaweli-reach.png',
        link: 'https://www.tripadvisor.com/Hotel_Review-g304138-d316941-Reviews-Mahaweli_Reach_Hotel-Kandy_Kandy_District_Central_Province.html'
      },
      // Galle
      {
        name: 'Hotel Riu Sri Lanka',
        location: 'Galle',
        blurb: 'All-inclusive mega resort with multiple pools, themed dining and a pristine Ahungalla beach strip.',
        image: 'Resources/hotels/galle/hotel-riu-sri-lanka.jpg',
        link: 'https://www.tripadvisor.com/Hotel_Review-g608521-d10039170-Reviews-Hotel_Riu_Sri_Lanka-Ahungalla_Galle_District_Southern_Province.html'
      },
      {
        name: 'Cinnamon Bentota Beach',
        location: 'Galle',
        blurb: 'Revived Geoffrey Bawa icon with tropical courtyards, curated dining and lagoon adventures.',
        image: 'Resources/hotels/galle/cinnamon-bentota-beach.jpg',
        link: 'https://www.tripadvisor.com/Hotel_Review-g297895-d15292088-Reviews-Cinnamon_Bentota_Beach_Signature_Selection-Bentota_Galle_District_Southern_Province.html'
      },
      {
        name: 'Taj Bentota Resort & Spa',
        location: 'Galle',
        blurb: 'Iconic clifftop retreat combining Indian Ocean views, Ayurvedic spa rituals and famed Taj service.',
        image: 'Resources/hotels/galle/taj-bentota.png',
        link: 'https://www.tripadvisor.com/Hotel_Review-g297895-d306383-Reviews-Taj_Bentota_Resort_Spa-Bentota_Galle_District_Southern_Province.html'
      },
      {
        name: 'Radisson Blu Resort Galle',
        location: 'Galle',
        blurb: 'Beachfront glass façades, rooftop lounge and a palm-lined infinity pool minutes from Galle Fort.',
        image: 'Resources/hotels/galle/radission.png',
        link: 'https://www.tripadvisor.com/Hotel_Review-g297896-d10954536-Reviews-Radisson_Blu_Resort_Galle-Galle_Galle_District_Southern_Province.html'
      },
      {
        name: 'Le Grand Galle',
        location: 'Galle',
        blurb: 'Luxury suites perched by the lighthouse with plunge pools and unobstructed fort vistas.',
        image: 'Resources/hotels/galle/le-grand-galle.png',
        link: 'https://www.tripadvisor.com/Hotel_Review-g297896-d14033359-Reviews-Le_Grand_Galle-Galle_Galle_District_Southern_Province.html'
      },
      {
        name: 'Heritance Ahungalla',
        location: 'Galle',
        blurb: 'A Geoffrey Bawa masterpiece with twin infinity pools, sunset lounges and award-winning cuisine.',
        image: 'Resources/hotels/galle/heritance-ahungalla.jpg',
        link: 'https://www.tripadvisor.com/Hotel_Review-g608521-d496623-Reviews-Heritance_Ahungalla-Ahungalla_Galle_District_Southern_Province.html'
      },
      {
        name: 'Jetwing Saman Villas',
        location: 'Galle',
        blurb: 'Iconic boutique escape with cliff-edge suites, private plunge pools and butler service.',
        image: 'Resources/hotels/galle/jetwing-saman.png',
        link: 'https://www.tripadvisor.com/Hotel_Review-g297895-d306376-Reviews-Jetwing_Saman_Villas_A_Luxury_Reserve-Bentota_Galle_District_Southern_Province.html'
      },
      {
        name: 'Thaproban Pavilion Waves',
        location: 'Galle',
        blurb: 'Chic all-suite hideaway on Unawatuna bay with swim-up pool bar and easy reef access.',
        image: 'Resources/hotels/galle/thaproban-pavilion-waves.jpg',
        link: 'https://www.tripadvisor.com/Hotel_Review-g644047-d13223642-Reviews-Thaproban_Pavilion_Waves-Unawatuna_Galle_District_Southern_Province.html'
      }
    ];

    const shuffledHotels = [...hotelPool].sort(() => Math.random() - 0.5);
    const featuredHotels = shuffledHotels.slice(0, 4);

    featuredHotelsContainer.innerHTML = featuredHotels
      .map(
        hotel => `
        <article class="place-card">
          <a href="${hotel.link}" target="_blank" rel="noopener noreferrer">
            <img src="${hotel.image}" alt="${hotel.name}" class="place-photo" />
          </a>
          <h3>${hotel.name}</h3>
          <p><strong>${hotel.location}</strong> · ${hotel.blurb}</p>
          <a class="btn-view-guide" href="${hotel.link}" target="_blank" rel="noopener noreferrer">View details</a>
        </article>`
      )
      .join('');
  }

  // Cafe category filtering on individual city pages
  document.querySelectorAll('.cafe-detail-section').forEach(section => {
    const buttons = section.querySelectorAll('.city-subcategory[data-filter]');
    const cards = section.querySelectorAll('.food-card[data-category]');
    if (!buttons.length || !cards.length) return;

    visibilityState.prepare(Array.from(cards));

    const defaultButton =
      Array.from(buttons).find(btn => btn.dataset.filter === 'all') || buttons[0];
    if (defaultButton) defaultButton.classList.add('active-chip');

    buttons.forEach(button => {
      button.addEventListener('click', () => {
        const filter = button.dataset.filter;

        buttons.forEach(btn => btn.classList.remove('active-chip'));
        button.classList.add('active-chip');

        cards.forEach(card => {
          const category = card.dataset.category;
          const matches = filter === 'all' || category === filter;
          visibilityState.hideForCategory(card, !matches);
          if (matches && visibilityState.isVisible(card)) {
            animateCardReveal(card);
          }
        });
      });
    });
  });

  // Guide modal interactions on guides page
  const guideProfiles = {
    kasun: {
      name: 'Kasun Perera',
      city: 'Ella · Hill Country',
      driver: 'Driver guide · Hybrid car',
      experience: '6 yrs experience',
      description:
        'Kasun specialises in scenic hikes around Ella, handling transport between viewpoints and arranging sunrise treks with locally sourced breakfasts.',
      reviews: [
        { quote: 'Knew the Nine Arch Bridge sunrise schedule perfectly.', author: 'Maya & Lewis' },
        { quote: 'Calm driver on winding roads and great photo tips.', author: 'Jon, Australia' }
      ]
    },
    nimasha: {
      name: 'Nimasha Fernando',
      city: 'Kandy · Cultural Triangle',
      driver: 'Guide only · partners with trusted drivers',
      experience: '4 yrs experience',
      description:
        'Story-driven walking tours through Kandy Lake, local markets and the Temple of the Tooth with optional cultural show add-ons.',
      reviews: [
        { quote: 'Her stories made the temple history feel alive.', author: 'Priyanka, India' },
        { quote: 'Handled language needs flawlessly for our group.', author: 'Team Berlin' }
      ]
    },
    ruwan: {
      name: 'Ruwan Jayasinghe',
      city: 'Galle · Southern Coast',
      driver: 'Driver guide · 7-seater van',
      experience: '10 yrs experience',
      description:
        'Beach-to-jungle itineraries covering Galle Fort, cinnamon trails and river safaris. Comfortable van with child seats on request.',
      reviews: [
        { quote: 'Kept the kids entertained between stops.', author: 'The Harris family' },
        { quote: 'Arranged delicious street food tastings en route.', author: 'Luca & Emma' }
      ]
    },
    tharindi: {
      name: 'Tharindi Silva',
      city: 'Kandy & Ella · Dual base',
      driver: 'Guide only · works with partner driver',
      experience: '5 yrs experience',
      description:
        'Boutique itineraries focused on tea rituals, artisan studios and mindful hikes. Great for solo travelers or couples.',
      reviews: [
        { quote: 'Helped us craft a custom tea tasting afternoon.', author: 'Sienna & Mark' },
        { quote: 'Super responsive on WhatsApp before the trip.', author: 'Akira, Japan' }
      ]
    },
    chaminda: {
      name: 'Chaminda Rathnayake',
      city: 'Islandwide',
      driver: 'Driver guide · SUV',
      experience: '12 yrs experience',
      description:
        'Long-distance expert covering island loops, wildlife safaris and airport transfers. Comfortable SUV with Wi-Fi and cold towels.',
      reviews: [
        { quote: 'Smooth rides from Colombo to Sigiriya and beyond.', author: 'Helena, Sweden' },
        { quote: 'Loved the surprise fruit stops along the way.', author: 'Miguel & Ana' }
      ]
    }
  };

  const modalOverlay = document.getElementById('guide-modal-overlay');
  const modalName = document.getElementById('modal-guide-name');
  const modalCity = document.getElementById('modal-guide-city');
  const modalDriver = document.getElementById('modal-guide-driver');
  const modalExperience = document.getElementById('modal-guide-experience');
  const modalDescription = document.getElementById('modal-guide-description');
  const modalReviews = document.getElementById('modal-guide-reviews');

  if (modalOverlay && modalName && modalCity && modalDriver && modalExperience && modalDescription && modalReviews) {
    const openGuideModal = guideId => {
      const data = guideProfiles[guideId];
      if (!data) return;

      modalName.textContent = data.name;
      modalCity.textContent = data.city;
      modalDriver.textContent = data.driver;
      modalExperience.textContent = data.experience;
      modalDescription.textContent = data.description;
      modalReviews.innerHTML = data.reviews
        .map(
          review => `
            <div class="modal-review-item">
              <p class="modal-review-quote">“${review.quote}”</p>
              <p class="modal-review-author">— ${review.author}</p>
            </div>`
        )
        .join('');

      modalOverlay.classList.add('visible');
      document.body.classList.add('modal-open');
    };

    const closeGuideModal = () => {
      modalOverlay.classList.remove('visible');
      document.body.classList.remove('modal-open');
    };

    modalOverlay.addEventListener('click', event => {
      if (event.target === modalOverlay) {
        closeGuideModal();
      }
    });

    const closeBtn = modalOverlay.querySelector('.modal-close-btn');
    if (closeBtn) {
      closeBtn.addEventListener('click', closeGuideModal);
    }

    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && modalOverlay.classList.contains('visible')) {
        closeGuideModal();
      }
    });

    document.querySelectorAll('.guide-card[data-guide-id]').forEach(card => {
      const guideId = card.getAttribute('data-guide-id');
      const button = card.querySelector('.btn-view-guide');
      if (!guideId || !button) return;
      button.addEventListener('click', () => openGuideModal(guideId));
    });
  }
  initSearchBlocks();
});