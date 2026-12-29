import { LuShoppingCart, LuWrench, LuBuilding2, LuBriefcase, LuPenLine, LuNewspaper, LuGraduationCap, LuCloud, LuCalendarCheck, LuSearch, LuMessagesSquare, LuUtensils } from 'react-icons/lu';

export const GROUPS = ['All', 'Sell Online', 'Services', 'Business', 'Content', 'Platforms'];

const t = (slug, name, group, Icon, plan, desc, examples) => ({ slug, name, group, Icon, plan, desc, examples });

export const TYPES = [
  t('ecommerce', 'E-commerce Website', 'Sell Online', LuShoppingCart, 'admin', 'Sell products online with a cart, checkout and payment options.', 'Amazon, Flipkart, Myntra'),
  t('service', 'Service-Based Website', 'Services', LuWrench, 'starter', 'Show your services and collect customer enquiries or bookings.', 'Electrician, salon, consultancy, marketing agency'),
  t('corporate', 'Corporate / Business Website', 'Business', LuBuilding2, 'starter', 'Present your company profile, services, team and contact details.', 'IT companies, manufacturers'),
  t('portfolio', 'Portfolio Website', 'Business', LuBriefcase, 'starter', 'Showcase your skills, projects and achievements.', 'Developer, photographer, designer'),
  t('blog', 'Blog Website', 'Content', LuPenLine, 'content', 'Publish articles, guides, tutorials and opinions.', 'Tech blogs, travel blogs'),
  t('news', 'News / Media Website', 'Content', LuNewspaper, 'admin', 'Publish news, current affairs and media with sections and editors.', 'BBC, NDTV'),
  t('elearning', 'Education / E-learning Website', 'Platforms', LuGraduationCap, 'admin', 'Offer courses, classes, study material and assessments.', 'Coursera, Udemy'),
  t('saas', 'SaaS Website', 'Platforms', LuCloud, 'admin', 'Offer an online software tool, often sold as a subscription.', 'Canva, Notion'),
  t('booking', 'Booking / Reservation Website', 'Services', LuCalendarCheck, 'admin', 'Let customers book appointments, rooms, tickets or other slots.', 'BookMyShow, MakeMyTrip'),
  t('jobs', 'Job Portal Website', 'Platforms', LuSearch, 'admin', 'Connect employers with job seekers through listings and applications.', 'Naukri, Indeed'),
  t('forum', 'Community / Forum Website', 'Platforms', LuMessagesSquare, 'admin', 'Let members discuss topics, ask questions and share knowledge.', 'Reddit, Quora'),
  t('restaurant', 'Restaurant / Food Ordering Website', 'Sell Online', LuUtensils, 'content', 'Display your menu and take food orders or table requests.', 'A restaurant\'s own ordering site'),
];
