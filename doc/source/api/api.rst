.. _api:

==============================
Programátorské rozhraní  (API)
==============================

Programátorské rozhraní je založeno na WSDL službách s možností
přenosu dat v XML formátu. Služby jsou popsány v samostatných 
kapitolách.

API je tvořeno sadou služeb:
 - Jádro - příjem dat
 - Jádro - management dat
 - `Transformační agent - příjem požadavků <https://docs.lightcomp.cz/aron/transfagent/1.x/api.html>`__
   (popsáno v dokumentaci transformačního agenta)

Výměnný datový formát pro zasílání informací o APU se označuje jako :ref:`APUX <api_apux>`.
  
.. toctree::
   
   apux.rst
   jadro-prijem.rst
   jadro-api.rst
